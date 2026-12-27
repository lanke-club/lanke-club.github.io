# Fetches finished games from the room server's archive. Casual games go to _data/games/online/<id>.yml;
# 正式比赛 (official: true) go into the season, _data/games/<season>/<月日场次>.yml, in the shape of the
# 第八届 game files, with the medals the record proves and a `review` list of what is still to settle
# (speech-dependent medals, 本场最佳/鼓励奖, 警告). Run by .github/workflows/online-games.yml.
#   ARCHIVE_KEY=… ruby scripts/fetch-online-games.rb
require 'json'
require 'yaml'
require 'date'
require 'net/http'
require 'uri'

root = File.expand_path('../_data/games', __dir__)
online = File.join(root, 'online')
load_yml = ->(f) { YAML.safe_load_file(f, permitted_classes: [Date]) || {} }
since = Dir[File.join(root, '*', '*.yml')].map { |f| load_yml.(f)['finished'].to_i }.max || 0
key = ENV['ARCHIVE_KEY'].to_s
if key.empty?
  puts 'ARCHIVE_KEY not set, nothing to fetch'
  exit 0
end
base = ENV['PLAY_API'] || 'https://play.lanke.fun'

def official_file(root, g, load_yml)
  season = g['season'].to_s.gsub(/[^\w]/, '')
  dir = File.join(root, season)
  Dir.mkdir(dir) unless Dir.exist?(dir)
  files = Dir[File.join(dir, '*.yml')]
  return nil if files.any? { |f| load_yml.(f)['source'] == g['id'] } # already written
  mmdd = g['date'].to_s[5, 5].delete('-')
  n = files.count { |f| File.basename(f).start_with?(mmdd) } + 1
  id = format('%s%d', mmdd, n)
  order = (files.map { |f| load_yml.(f)['order'].to_i }.max || 0) + 1
  medals = g['medals'] || {}
  rec = {
    'id' => id, 'order' => order, 'season' => season.delete('s').to_i, 'date' => g['date'],
    'board_ref' => g['board_ref'], 'host' => '', 'referee' => g['referee'].to_s,
    'result' => g['result'], 'why' => g['why'], 'third_party' => g['third_party'],
    'players' => g['players'].map do |p|
      m = Array(medals[p['seat'].to_s] || medals[p['seat']])
      p.merge(m.empty? ? {} : { 'medals' => m })
    end,
    'votes' => g['votes'],
    'cards' => g['cards'],
    'review' => g['review'],
    'recap' => g['recap'],
    'source' => g['id'], 'finished' => g['finished']
  }
  rec.delete('cards') if Array(rec['cards']).empty?
  [File.join(dir, "#{id}.yml"), "# 网站上帝自动记录（正式比赛）。review 里的事项核对完后删掉对应行；MVP/SVP 写在 players 的 award 里。\n", rec]
end

loop do
  res = Net::HTTP.get_response(URI("#{base}/api/games?key=#{URI.encode_www_form_component(key)}&since=#{since}"))
  raise "archive: #{res.code} #{res.body[0, 200]}" unless res.is_a?(Net::HTTPSuccess)
  list = JSON.parse(res.body)
  break if list.empty?
  list.each do |g|
    g['votes'] = Array(g['votes']).map { |v| v.merge('cast' => v['cast'].to_h { |k, c| [k.to_i, c] }) }
    if g['official']
      out = official_file(root, g, load_yml)
      if out
        path, head, rec = out
        File.write(path, head + rec.to_yaml(line_width: -1).sub(/\A---\n/, ''))
        puts "wrote #{path.sub(root + '/', '')}"
      end
    else
      path = File.join(online, "#{g['id'].gsub(/[^\w-]/, '')}.yml")
      File.write(path, "# 网站上帝自动记录\n" + g.to_yaml(line_width: -1).sub(/\A---\n/, ''))
      puts "wrote #{File.basename(path)}"
    end
    since = [since, g['finished'].to_i].max
  end
  break if list.size < 200
end
