const { Colors }      = require('discord.js');
const { em }          = require('../utils/embed');
const { getGuildConfig } = require('../utils/storage');

module.exports = {
  name: 'guildMemberAdd',

  async execute(client, member) {
    const cfg = getGuildConfig(member.guild.id);

    // ── Welcome ──────────────────────────────────────────────────────────
    if (cfg.welcome_channel) {
      const ch = member.guild.channels.cache.get(cfg.welcome_channel);
      if (ch) {
        const msg = (cfg.welcome_msg || 'Welcome {member} to **{server}**! You are member #{count}.')
          .replace('{member}', `<@${member.id}>`)
          .replace('{server}', member.guild.name)
          .replace('{count}',  String(member.guild.memberCount))
          .replace('{name}',   member.displayName);

        await ch.send({
          embeds: [em('👋 Welcome!', msg, Colors.Green, { thumb: member.user.displayAvatarURL() })],
        });
      }
    }

    // ── Auto Role ────────────────────────────────────────────────────────
    if (cfg.auto_role) {
      const role = member.guild.roles.cache.get(cfg.auto_role);
      if (role) { try { await member.roles.add(role); } catch {} }
    }
  },
};
