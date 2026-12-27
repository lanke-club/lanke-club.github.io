# 金狼杯: turns the per-game records in _data/games/<season>/*.yml into
#   /jinlang/<season>/            天梯榜 (ladder)
#   /jinlang/<season>/games/      赛况列表
#   /jinlang/<season>/games/<id>/ 单局赛况
#   /jinlang/<season>/service/    服务积分（柯基）: 参赛 + 当上帝, rules in the season file
#   /jinlang/<season>/ladder.json the computed ladder, for checking
# Points and 成就 follow _data/seasons/<season>.yml. Nothing here is stored by hand: change a
# game file and the ladder is recomputed on the next build.
require 'json'

module Lanke
  module Jinlang
    class GenPage < Jekyll::Page
      def initialize(site, dir, layout, data, name = 'index.html', content = '')
        @site = site
        @base = site.source
        @dir = dir
        @name = name
        process(@name)
        @content = content
        @data = { 'layout' => layout }.merge(data)
      end
    end

    class Generator < Jekyll::Generator
      safe true
      priority :normal

      def generate(site)
        seasons = site.data['seasons'] || {}
        games_by_season = site.data['games'] || {}
        players = site.data['players'] || {}
        aliases = players['aliases'] || {}
        known = Array(players['names'])
        seasons.each do |key, cfg|
          games = (games_by_season[key] || {}).values.sort_by { |g| g['order'].to_i }
          if games.empty? # still publish the (empty) card list, for the room server
            site.pages << GenPage.new(site, "jinlang/#{key}", nil, { 'layout' => nil }, 'cards.json', '{}')
            next
          end
          build_season(site, key, cfg, games, aliases, known)
        end
      end

      private

      def build_season(site, key, cfg, games, aliases, known)
        # 板子: board_ref (a rulebook setup id) links to that 版型; board is the plain name otherwise.
        medal_cat = {}
        cat_medals = Hash.new { |h, k| h[k] = [] }
        tier_pts = cfg.dig('points', 'medal_tiers') || {}
        medal_pts = {}
        medal_tier = {}
        (cfg['medals'] || {}).each do |cat, list|
          list.each do |m|
            medal_cat[m['name']] = cat
            cat_medals[cat] << m['name']
            medal_pts[m['name']] = tier_pts[m['tier']].to_i
            medal_tier[m['name']] = m['tier']
          end
        end

        setups = {}
        (site.data['rulebook'] || {}).each_value do |book|
          Array(book['setups']).each do |st|
            setups[st['id']] = { 'name' => st['name'].to_s.sub(/\A(\s*<[^>]+>)+/, '').sub(/<.*/m, '').strip, 'url' => "#{book['page']}##{st['id']}" }
          end
        end

        mcount = Hash.new { |h, k| h[k] = Hash.new(0) }
        streak = Hash.new(0)
        third_wins = Hash.new(0)
        totals = {}
        unknown = []
        svc = Hash.new { |h, k| h[k] = { 'name' => k, 'played' => 0, 'hosted' => 0 } }
        # 卡片 (赛制 三): 更新卡 for 一次本场最佳或两次鼓励奖, 点将卡 for a 紫金 medal; at most one of each
        # (不可以累积); a game's `cards:` list uses them up before that game's awards count.
        cards = Hash.new { |h, k| h[k] = { '更新卡' => false, '点将卡' => false } }
        svp_n = Hash.new(0)

        games.each do |g|
          third = g['third_party'] == true
          pts_cfg = cfg.dig('points', third ? 'third_party' : 'normal') || {}
          ach_pts = pts_cfg['achievement'].to_i
          if g['board_ref']
            st = setups[g['board_ref']] or raise "金狼杯 #{g['id']}: 版型 #{g['board_ref']} 不在 _data/rulebook/"
            g['board'] = st['name']
            g['board_url'] = st['url']
          end
          g['mvps'] = []
          g['svps'] = []
          Array(g['cards']).each do |c|
            n = aliases[c['name']] || c['name']
            cards[n][c['card']] = false if %w[更新卡 点将卡].include?(c['card'])
          end
          Array(g['players']).each do |pl|
            name = aliases[pl['name']] || pl['name']
            pl['name'] = name
            unknown << "#{g['id']}##{pl['seat']} #{name}" unless known.include?(name)
            medals = Array(pl['medals'])
            medals.each do |m|
              raise "金狼杯 #{g['id']}##{pl['seat']}: 未知勋章「#{m}」（不在 _data/seasons/#{key}.yml）" unless medal_cat.key?(m)
            end
            win = pl['win'] == true
            ach = []
            medals.each do |m|
              mcount[name][m] += 1
              ach << ['潜心的工匠', "#{m}第#{mcount[name][m]}枚"] if (mcount[name][m] % 5).zero?
            end
            medals.map { |m| medal_cat[m] }.uniq.each do |cat|
              now = cat_medals[cat].map { |m| mcount[name][m] }.min
              before = cat_medals[cat].map { |m| mcount[name][m] - medals.count(m) }.min
              ach << ['行业的翘楚', "#{cat}第#{now}套"] if now > before
            end
            wolf_medal = medals.any? { |m| medal_cat[m] == '狼人' }
            kinds = medals.uniq.size
            ach << ['凯旋的勇士', "#{kinds}种勋章"] if (wolf_medal && kinds >= 5) || (!wolf_medal && kinds >= 4)
            if third
              if win
                third_wins[name] += 1
                ach << ['权谋的王者', "第#{third_wins[name]}次第三方局胜利"] if (third_wins[name] % 3).zero?
              end
            elsif win
              streak[name] += 1
              if streak[name] == 5
                ach << ['进击的巨人', '连胜5局']
                streak[name] = 0
              end
            else
              streak[name] = 0
            end

            award = pl['award']
            pts = (win ? pts_cfg['win'].to_i : 0)
            pts += pts_cfg['mvp'].to_i if award == 'MVP'
            pts += pts_cfg['svp'].to_i if award == 'SVP'
            pts += medals.sum { |m| medal_pts[m] } unless pts_cfg['medals'] == false
            pts += ach_pts * ach.size
            pl['points'] = pts
            pl['achievements'] = ach.map { |a, why| { 'name' => a, 'why' => why } }
            cards[name]['更新卡'] = true if award == 'MVP'
            if award == 'SVP'
              svp_n[name] += 1
              cards[name]['更新卡'] = true if svp_n[name].even?
            end
            cards[name]['点将卡'] = true if medals.any? { |m| medal_tier[m] == '紫金' } && pts_cfg['medals'] != false
            g['mvps'] << pl if award == 'MVP'
            g['svps'] << pl if award == 'SVP'

            t = (totals[name] ||= { 'name' => name, 'points' => 0, 'games' => 0, 'wins' => 0, 'mvp' => 0,
                                    'svp' => 0, 'medals' => 0, 'achievements' => 0 })
            t['points'] += pts
            t['games'] += 1
            t['wins'] += 1 if win
            t['mvp'] += 1 if award == 'MVP'
            t['svp'] += 1 if award == 'SVP'
            t['medals'] += medals.size
            t['achievements'] += ach.size
          end
          g['url'] = "/jinlang/#{key}/games/#{g['id']}/"
          if g['host'].to_s.strip != ''
            g['host'] = aliases[g['host']] || g['host']
            unknown << "#{g['id']} 上帝 #{g['host']}" unless known.include?(g['host'])
          end
          Array(g['players']).each { |pl| svc[pl['name']]['played'] += 1 }
          svc[g['host']]['hosted'] += 1 if g['host'].to_s.strip != ''
        end
        unless unknown.empty?
          Jekyll.logger.warn '金狼杯:', "#{unknown.size} 个名字不在 _data/players.yml：#{unknown.uniq.first(10).join('，')}"
        end

        levels = Array(cfg['levels']).sort_by { |l| l['min'].to_i }
        ladder = totals.values.sort_by { |t| [-t['points'], -t['wins'], t['name']] }
        rank = 0
        ladder.each_with_index do |t, i|
          rank = i + 1 if i.zero? || ladder[i - 1]['points'] != t['points']
          t['rank'] = rank
          t['win_rate'] = t['games'].zero? ? 0 : (100.0 * t['wins'] / t['games']).round(1)
          t['level'] = levels.select { |l| t['points'] >= l['min'].to_i }.map { |l| l['name'] }.last
        end

        sc = cfg['service'] || {}
        rewards = Array(sc['rewards']).sort_by { |r| -r['min'].to_i }
        service = svc.values.each do |t|
          t['points'] = t['played'] * sc['play'].to_i + t['hosted'] * sc['host'].to_i
          t['reward'] = rewards.find { |r| t['points'] >= r['min'].to_i }&.fetch('name')
        end.sort_by { |t| [-t['points'], t['name']] }
        service.each_with_index do |t, i|
          t['rank'] = i.positive? && service[i - 1]['points'] == t['points'] ? service[i - 1]['rank'] : i + 1
        end

        base = "jinlang/#{key}"
        common = { 'season' => cfg, 'season_key' => key, 'page_kind' => 'page' }
        site.pages << GenPage.new(site, base, 'jinlang-ladder',
                                  common.merge('title' => "#{cfg['name']} · 天梯榜", 'ladder' => ladder,
                                               'game_count' => games.size))
        site.pages << GenPage.new(site, "#{base}/service", 'jinlang-service',
                                  common.merge('title' => "#{cfg['name']} · 服务积分", 'service' => service,
                                               'game_count' => games.size))
        site.pages << GenPage.new(site, "#{base}/games", 'jinlang-games',
                                  common.merge('title' => "#{cfg['name']} · 赛况", 'games' => games.reverse))
        games.each_with_index do |g, i|
          nav = { 'prev_game' => i.positive? ? games[i - 1] : nil, 'next_game' => games[i + 1] }
          site.pages << GenPage.new(site, "#{base}/games/#{g['id']}", 'jinlang-game',
                                    common.merge(nav).merge('title' => "#{g['id']} #{g['board']}", 'game' => g))
        end
        json = JSON.pretty_generate(
          'season' => cfg['name'],
          'ladder' => ladder,
          'service' => service,
          'games' => games.map do |g|
            { 'id' => g['id'], 'players' => g['players'].map { |p| p.slice('seat', 'name', 'role', 'win', 'award', 'medals', 'points', 'achievements') } }
          end
        )
        site.pages << GenPage.new(site, base, nil, { 'layout' => nil }, 'ladder.json', json)
        held = cards.select { |_, c| c.values.any? }.sort.to_h
        site.pages << GenPage.new(site, base, nil, { 'layout' => nil }, 'cards.json', JSON.pretty_generate(held))
      end
    end
  end
end
