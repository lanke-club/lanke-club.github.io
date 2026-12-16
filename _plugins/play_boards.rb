# 狼人杀房间 (/play/) data: turns the rulebook setups and the 角色全册 into
#   /play/boards.json  every 版型 with its role list ([{name, count, camp}], camp 狼 / 好 / 三)
#   /play/roles.json   role name → {camp, icon, rules} for the role card shown to each player
#   /play/players.json the roster, for the name box when taking a seat
# Lineups look like "1 [白狼王](#white-wolf-king)，3 [普狼](#werewolf)；4 [村民](#villager)，…":
# the part before "；" is the wolf side. Roles missing from roles.yml still work, just without a card text.
require 'json'

module Lanke
  module PlayBoards
    SHORT = { '普狼' => '普通狼人', '村民' => '普通村民', '平民' => '普通村民' }.freeze

    class Generator < Jekyll::Generator
      safe true

      def generate(site)
        roles = site.data['roles'] || {}
        by_anchor = {}
        roles.each { |n, v| by_anchor[v['anchor']] = n if v.is_a?(Hash) && v['anchor'] }
        role_json = {}
        roles.each do |n, v|
          next unless v.is_a?(Hash)
          text = v['rules'].to_s
          camp = text[/\A\*\*[^*]+\*\* · (\S+)/, 1]
          role_json[n] = { 'camp' => camp == '狼' ? '狼' : (camp ? '好' : nil), 'icon' => v['icon'],
                           'rules' => text.sub(/\A\*\*[^*]+\*\*[^\n]*\n?/, '').strip }
        end
        boards = []
        Dir[File.join(site.source, '_data', 'rulebook', '*.yml')].sort.each do |f|
          book = site.data.dig('rulebook', File.basename(f, '.yml')) || {}
          Array(book['setups']).each do |s|
            next unless s['lineup']
            list = parse(s['lineup'], by_anchor)
            next if list.empty?
            boards << { 'id' => s['id'], 'name' => s['name'].to_s.gsub(/<[^>]+>.*/m, '').strip,
                        'book' => book['title'], 'page' => book['page'], 'roles' => list, 'order' => s['order'] }
          end
        end
        site.pages << json_page(site, 'boards.json', boards)
        site.pages << json_page(site, 'roles.json', role_json)
        site.pages << json_page(site, 'players.json', Array(site.data.dig('players', 'names')))
      end

      private

      def parse(lineup, by_anchor)
        wolf_part, good_part = lineup.split(/；/, 2)
        good_part, wolf_part = wolf_part, '' if good_part.nil?
        out = []
        [[wolf_part, '狼'], [good_part.to_s, '好']].each do |part, camp|
          part.split(/[，,；;]/).map(&:strip).reject(&:empty?).each do |it|
            m = it.match(/\A(\d+)\s*(?:\[([^\]]+)\]\(#([^)]+)\)|(.+))\z/)
            next unless m
            shown = (m[2] || m[4]).strip.sub(/（.*）\z/, '')
            full = (m[3] && by_anchor[m[3]]) || SHORT[shown] || shown
            out << { 'name' => shown, 'role' => full, 'count' => m[1].to_i, 'camp' => camp }
          end
        end
        out
      end

      def json_page(site, name, obj)
        page = Jekyll::PageWithoutAFile.new(site, site.source, 'play', name)
        page.content = JSON.generate(obj)
        page.data['layout'] = nil
        page
      end
    end
  end
end
