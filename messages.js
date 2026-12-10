const {
  SlashCommandBuilder, Colors, PermissionFlagsBits, EmbedBuilder,
} = require('discord.js');
const { em }                         = require('../../utils/embed');

async function reply(i, embed, ephemeral = false) {
  if (i.replied || i.deferred) return i.followUp({ embeds: [embed], ephemeral });
  return i.reply({ embeds: [embed], ephemeral });
}

module.exports = [

  // ── /clear ────────────────────────────────────────────────────────────────
  {
    data: new SlashCommandBuilder()
      .setName('clear')
      .setDescription('🧹 حذف رسائل من القناة بفلاتر متعددة')
      .addIntegerOption(o => o.setName('amount').setDescription('عدد الرسائل (1–500)').setRequired(true).setMinValue(1).setMaxValue(500))
      .addUserOption(o => o.setName('member').setDescription('احذف رسائل عضو معين فقط'))
      .addBooleanOption(o => o.setName('bots_only').setDescription('احذف رسائل البوتات فقط'))
      .addBooleanOption(o => o.setName('has_links').setDescription('احذف الرسائل التي تحتوي روابط'))
      .addBooleanOption(o => o.setName('has_attachments').setDescription('احذف الرسائل التي تحتوي ملفات')),
    async execute(i) {
      if (!i.memberPermissions.has(PermissionFlagsBits.ManageMessages))
        return reply(i, em('🚫', 'تحتاج صلاحية **Manage Messages**.', Colors.Red), true);
      await i.deferReply({ ephemeral: true });
      const amount = i.options.getInteger('amount');
      const member = i.options.getMember('member');
      const bots   = i.options.getBoolean('bots_only');
      const links  = i.options.getBoolean('has_links');
      const atts   = i.options.getBoolean('has_attachments');
      const fetched = await i.channel.messages.fetch({ limit: Math.min(amount + 10, 100) });
      let toDelete = fetched;
      if (member) toDelete = toDelete.filter(m => m.author.id === member.id);
      if (bots)   toDelete = toDelete.filter(m => m.author.bot);
      if (links)  toDelete = toDelete.filter(m => /https?:\/\//.test(m.content));
      if (atts)   toDelete = toDelete.filter(m => m.attachments.size > 0);
      const limited = new Map([...toDelete.entries()].slice(0, amount));
      const deleted = await i.channel.bulkDelete(limited, true).catch(() => null);
      const filters = [
        member ? `من: **${member.user.tag}**` : '',
        bots   ? 'بوتات فقط' : '',
        links  ? 'تحتوي روابط' : '',
        atts   ? 'تحتوي ملفات' : '',
      ].filter(Boolean);
      i.editReply({ embeds: [new EmbedBuilder()
        .setTitle('🧹 تم الحذف')
        .setDescription([
          `**حُذفت:** ${deleted?.size ?? 0} رسالة`,
          filters.length ? `**فلتر:** ${filters.join(' • ')}` : '',
          `**بواسطة:** <@${i.user.id}>`,
        ].filter(Boolean).join('\n'))
        .setColor(Colors.Blue).setTimestamp()
      ]});
    },
  },

  // ── /clearuser ────────────────────────────────────────────────────────────
  {
    data: new SlashCommandBuilder()
      .setName('clearuser')
      .setDescription('🧹 حذف رسائل عضو معين في القناة الحالية')
      .addUserOption(o => o.setName('member').setDescription('العضو').setRequired(true))
      .addIntegerOption(o => o.setName('amount').setDescription('عدد الرسائل للبحث (افتراضي: 100)').setMinValue(1).setMaxValue(500)),
    async execute(i) {
      if (!i.memberPermissions.has(PermissionFlagsBits.ManageMessages))
        return reply(i, em('🚫', 'تحتاج صلاحية **Manage Messages**.', Colors.Red), true);
      await i.deferReply({ ephemeral: true });
      const target  = i.options.getMember('member');
      const amount  = i.options.getInteger('amount') || 100;
      const fetched = await i.channel.messages.fetch({ limit: Math.min(amount, 100) });
      const toDel   = fetched.filter(m => m.author.id === target.id);
      if (!toDel.size)
        return i.editReply({ embeds: [new EmbedBuilder().setDescription(`ℹ️ لم أجد رسائل حديثة لـ **${target.user.tag}**.`).setColor(Colors.Blue)] });
      const deleted = await i.channel.bulkDelete(toDel, true).catch(() => null);
      i.editReply({ embeds: [new EmbedBuilder()
        .setTitle('🧹 تم الحذف')
        .setDescription([`**العضو:** ${target.user.tag}`, `**المحذوفة:** ${deleted?.size ?? 0} رسالة`, `**بواسطة:** <@${i.user.id}>`].join('\n'))
        .setColor(Colors.Blue).setThumbnail(target.user.displayAvatarURL())
      ]});
    },
  },

];