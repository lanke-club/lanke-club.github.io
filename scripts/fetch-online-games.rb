# Fetches finished games from the room server's archive and writes them as _data/games/online/<id>.yml.
# Run by .github/workflows/online-games.yml; needs ARCHIVE_KEY (the same secret the worker has).
#   ARCHIVE_KEY=… ruby scripts/fetch-online-games.rb
require 'json'
require 'yaml'
require 'net/http'
require 'uri'

dir = File.expand_path('../_data/games/online', __dir__)
since = Dir[File.join(dir, '*.yml')].map { |f| (YAML.safe_load_file(f, permitted_classes: [Date]) || {})['finished'].to_i }.max || 0
key = ENV['ARCHIVE_KEY'].to_s
if key.empty?
  puts 'ARCHIVE_KEY not set, nothing to fetch'
  exit 0
end
base = ENV['PLAY_API'] || 'https://play.lanke.fun'
loop do
  res = Net::HTTP.get_response(URI("#{base}/api/games?key=#{URI.encode_www_form_component(key)}&since=#{since}"))
  raise "archive: #{res.code} #{res.body[0, 200]}" unless res.is_a?(Net::HTTPSuccess)
  list = JSON.parse(res.body)
  break if list.empty?
  list.each do |g|
    g['votes'] = Array(g['votes']).map { |v| v.merge('cast' => v['cast'].to_h { |k, c| [k.to_i, c] }) }
    path = File.join(dir, "#{g['id'].gsub(/[^\w-]/, '')}.yml")
    File.write(path, "# 网站上帝自动记录\n" + g.to_yaml(line_width: -1).sub(/\A---\n/, ''))
    puts "wrote #{File.basename(path)}"
    since = [since, g['finished'].to_i].max
  end
  break if list.size < 200
end
