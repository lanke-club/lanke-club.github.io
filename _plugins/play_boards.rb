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
          # 大小狼不见面: special wolves that only gain 狼刀 once the other wolves are dead (石像鬼, 隐狼,
          # 机械狼…) don't open their eyes with the wolf team; 隐狼 is told the wolves' numbers anyway.
          meet = if text =~ /其他狼人全部死亡后，你获得技能【(狼刀|猎杀)】|不与其他存活的狼人一起睁眼/
                   text =~ /告知你其他存活的狼人号码/ ? 'knows' : 'none'
                 end
          role_json[n] = { 'camp' => camp == '狼' ? '狼' : (camp ? '好' : nil), 'icon' => v['icon'], 'meet' => meet,
                           'third' => camp.to_s.include?('第三') || nil,
                           'rules' => text.sub(/\A\*\*[^*]+\*\*[^\n]*\n?/, '').strip }
        end
        @meet = role_json.transform_values { |v| v['meet'] }.compact
        boards = []
        Dir[File.join(site.source, '_data', 'rulebook', '*.yml')].sort.each do |f|
          book = site.data.dig('rulebook', File.basename(f, '.yml')) || {}
          Array(book['setups']).each do |s|
            lineup, order = s['lineup'], s['order']
            # older setups keep 角色配置 / 行动顺序 inside a text or html block instead
            unless lineup
              text = Array(s['blocks']).map { |b| b.is_a?(Hash) ? "#{b['text']}\n#{b['html']}" : '' }.join("\n")
              text = text.gsub(/<br\s*\/?>|<\/p>/, "\n").gsub(/<[^>]+>/, '').tr('⻤⺠', '鬼民')
              lineup = text[/角色配置\**[：:]\s*([^\n]+)/, 1]
              order ||= text[/行动顺序\**[：:]\s*([^\n]+)/, 1]
            end
            next unless lineup
            list = parse(lineup.strip, by_anchor, role_json)
            next if list.empty?
            name = s['name'] || s['heading'].to_s.split(/<br\s*\/?>/)[1]
            boards << { 'id' => s['id'], 'name' => name.to_s.sub(/\A(\s*<[^>]+>)+/, '').gsub(/<[^>]+>.*/m, '').strip,
                        'book' => book['title'], 'page' => book['page'], 'roles' => list, 'order' => order&.strip }
          end
        end
        site.pages << json_page(site, 'boards.json', boards)
        site.pages << json_page(site, 'roles.json', role_json)
        site.pages << json_page(site, 'players.json', Array(site.data.dig('players', 'names')))
      end

      private

      # "1 [白狼王](#white-wolf-king)，3 [普狼](#werewolf)；4 [村民](#villager)，…": before the last "；"
      # is the wolf side. A role's own card decides its camp when it says (第三方 roles, 混血儿…).
      def parse(lineup, by_anchor, role_json = {})
        # three parts (盗贼丘比特; 狼; 好 or 狼; 咒狐; 好): the extra part without 普狼 is the third party
        parts = lineup.tr("\u00a0", ' ').split(/[；;]/)
        sides = if parts.size == 1 then ['好']
                elsif parts.size == 2 then %w[狼 好]
                else parts.map { |pt| pt =~ /狼/ ? '狼' : pt =~ /村民|平民|预言家|羊驼|女巫|猎人|守卫/ ? '好' : '三' }
                end
        out = []
        parts.zip(sides).each do |part, side|
          part.split(/[，,]/).map(&:strip).reject(&:empty?).each do |it|
            m = it.match(/\A(\d+)\s*(?:\[([^\]]+)\]\(#([^)]+)\)|(.+))\z/)
            next unless m
            shown = (m[2] || m[4]).strip.sub(/（.*）\z/, '')
            full = (m[3] && by_anchor[m[3]]) || SHORT[shown] || shown
            camp = role_json.dig(full, 'third') ? '三' : side
            item = { 'name' => shown, 'role' => full, 'count' => m[1].to_i, 'camp' => camp }
            item['meet'] = @meet[full] if camp == '狼' && @meet[full]
            out << item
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
