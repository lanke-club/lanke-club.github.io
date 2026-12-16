# 网站上帝的对局记录: _data/games/online/*.yml (written by .github/workflows/online-games.yml from
# the room server's archive) → /play/games/ (list) and /play/games/<id>/ (one game: 身份、票型、全程记录).
# These are casual games; they are not part of any 金狼杯 season and give no points.
module Lanke
  module PlayGames
    class Generator < Jekyll::Generator
      safe true

      def generate(site)
        games = (site.data.dig('games', 'online') || {}).values.select { |g| g.is_a?(Hash) && g['id'] }
        setups = {}
        Dir[File.join(site.source, '_data', 'rulebook', '*.yml')].each do |f|
          book = site.data.dig('rulebook', File.basename(f, '.yml')) || {}
          Array(book['setups']).each { |st| setups[st['id']] = { 'name' => st['name'].to_s.sub(/\A(\s*<[^>]+>)+/, '').sub(/<.*/m, '').strip, 'url' => "#{book['page']}##{st['id']}" } }
        end
        games.each do |g|
          st = setups[g['board_ref']]
          g['board'] = st ? st['name'] : (g['board_name'] || g['board_ref'])
          g['board_url'] = st && st['url']
        end
        games = games.sort_by { |g| g['finished'].to_i }.reverse
        site.pages << Lanke::Jinlang::GenPage.new(site, 'play/games', 'play-games', 'title' => '网站上帝 · 对局记录', 'games' => games)
        games.each do |g|
          site.pages << Lanke::Jinlang::GenPage.new(site, "play/games/#{g['id']}", 'play-game', 'title' => "#{g['date']} #{g['board']}", 'game' => g)
        end
      end
    end
  end
end
