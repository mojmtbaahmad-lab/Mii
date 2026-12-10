const { SlashCommandBuilder, Colors, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { em }                                    = require('../../utils/embed');
const { getGuildConfig, setGuildConfig, deleteGuildConfigKey } = require('../../utils/storage');

async function reply(i, embed, ephemeral = false) {
  if (i.replied || i.deferred) return i.followUp({ embeds: [embed], ephemeral });
  return i.reply({ embeds: [embed], ephemeral });
}

function noPerms(i) {
  return reply(i, em('🚫', 'You need **Administrator** permission.', Colors.Red), true);
}

function statusEmoji(enabled) { return enabled ? '🟢 مفعّل' : '🔴 معطّل'; }

module.exports = [
  {
    data: new SlashCommandBuilder()
      .setName('protection').setDescription('نظام الحماية للسيرفر')

      // ── antispam ──────────────────────────────────────────────────────────
      .addSubcommandGroup(g => g
        .setName('antispam').setDescription('حماية من رسائل السبام')
        .addSubcommand(s => s.setName('enable').setDescription('تفعيل Anti-Spam')
          .addIntegerOption(o => o.setName('messages').setDescription('عدد الرسائل قبل الإجراء (افتراضي: 5)').setMinValue(3).setMaxValue(20))
          .addIntegerOption(o => o.setName('seconds').setDescription('خلال كم ثانية (افتراضي: 4)').setMinValue(2).setMaxValue(30)))
        .addSubcommand(s => s.setName('disable').setDescription('تعطيل Anti-Spam')))

      // ── antimention ───────────────────────────────────────────────────────
      .addSubcommandGroup(g => g
        .setName('antimention').setDescription('حماية من الذكر الجماعي')
        .addSubcommand(s => s.setName('enable').setDescription('تفعيل Anti-Mention')
          .addIntegerOption(o => o.setName('limit').setDescription('عدد المنشنات المسموحة (افتراضي: 5)').setMinValue(2).setMaxValue(20)))
        .addSubcommand(s => s.setName('disable').setDescription('تعطيل Anti-Mention')))

      // ── antilink ──────────────────────────────────────────────────────────
      .addSubcommandGroup(g => g
        .setName('antilink').setDescription('حماية من نشر الروابط')
        .addSubcommand(s => s.setName('enable').setDescription('تفعيل Anti-Link'))
        .addSubcommand(s => s.setName('disable').setDescription('تعطيل Anti-Link')))

      // ── antiraid ──────────────────────────────────────────────────────────
      .addSubcommandGroup(g => g
        .setName('antiraid').setDescription('حماية من الريد (انضمام جماعي مفاجئ)')
        .addSubcommand(s => s.setName('enable').setDescription('تفعيل Anti-Raid')
          .addIntegerOption(o => o.setName('joins').setDescription('عدد الانضمامات قبل الإجراء (افتراضي: 5)').setMinValue(3).setMaxValue(20))
          .addIntegerOption(o => o.setName('seconds').setDescription('خلال كم ثانية (افتراضي: 10)').setMinValue(3).setMaxValue(60)))
        .addSubcommand(s => s.setName('disable').setDescription('تعطيل Anti-Raid')))

      // ── status ────────────────────────────────────────────────────────────
      .addSubcommand(s => s.setName('status').setDescription('عرض حالة جميع أنظمة الحماية')),

    async execute(i) {
      if (!i.memberPermissions.has(PermissionFlagsBits.Administrator)) return noPerms(i);

      const group = i.options.getSubcommandGroup(false);
      const sub   = i.options.getSubcommand();
      const gid   = i.guild.id;
      const cfg   = getGuildConfig(gid);
      if (!cfg.protection) cfg.protection = {};

      // ── status ─────────────────────────────────────────────────────────
      if (!group && sub === 'status') {
        const p = cfg.protection;
        return reply(i, new EmbedBuilder()
          .setTitle('🛡️ حالة أنظمة الحماية')
          .setColor(0x5865f2)
          .addFields(
            {
              name:  '🚫 Anti-Spam',
              value: `${statusEmoji(p.antispam)}\n${p.antispam ? `الحد: **${p.antispam_limit||5}** رسائل / **${p.antispam_interval||4}** ثانية` : ''}`,
              inline: true,
            },
            {
              name:  '📢 Anti-Mention',
              value: `${statusEmoji(p.antimention)}\n${p.antimention ? `الحد: **${p.antimention_limit||5}** منشن` : ''}`,
              inline: true,
            },
            {
              name:  '🔗 Anti-Link',
              value: statusEmoji(p.antilink),
              inline: true,
            },
            {
              name:  '🚨 Anti-Raid',
              value: `${statusEmoji(p.antiraid)}\n${p.antiraid ? `الحد: **${p.antiraid_limit||5}** انضمام / **${p.antiraid_interval||10}** ثانية` : ''}`,
              inline: true,
            },
          )
          .setFooter({ text: 'الأعضاء الذين لديهم صلاحية Manage Messages محصّنون من Anti-Spam/Mention/Link' })
          .setTimestamp());
      }

      // ── antispam ───────────────────────────────────────────────────────
      if (group === 'antispam') {
        if (sub === 'enable') {
          cfg.protection.antispam          = true;
          cfg.protection.antispam_limit    = i.options.getInteger('messages') || 5;
          cfg.protection.antispam_interval = i.options.getInteger('seconds')  || 4;
          setGuildConfig(gid, 'protection', cfg.protection);
          return reply(i, new EmbedBuilder()
            .setTitle('✅ Anti-Spam مفعّل')
            .setDescription(`الإجراء عند **${cfg.protection.antispam_limit}** رسائل خلال **${cfg.protection.antispam_interval}** ثانية.\nالعقوبة: حذف الرسائل + إسكات **5 دقائق**.`)
            .setColor(Colors.Green));
        } else {
          cfg.protection.antispam = false;
          setGuildConfig(gid, 'protection', cfg.protection);
          return reply(i, em('🔴 Anti-Spam معطّل', 'تم تعطيل حماية السبام.', Colors.Red));
        }
      }

      // ── antimention ────────────────────────────────────────────────────
      if (group === 'antimention') {
        if (sub === 'enable') {
          cfg.protection.antimention       = true;
          cfg.protection.antimention_limit = i.options.getInteger('limit') || 5;
          setGuildConfig(gid, 'protection', cfg.protection);
          return reply(i, new EmbedBuilder()
            .setTitle('✅ Anti-Mention مفعّل')
            .setDescription(`الإجراء عند ذكر **${cfg.protection.antimention_limit}** أو أكثر دفعة واحدة.\nالعقوبة: حذف الرسالة + إسكات **10 دقائق**.`)
            .setColor(Colors.Green));
        } else {
          cfg.protection.antimention = false;
          setGuildConfig(gid, 'protection', cfg.protection);
          return reply(i, em('🔴 Anti-Mention معطّل', 'تم تعطيل حماية المنشنات.', Colors.Red));
        }
      }

      // ── antilink ───────────────────────────────────────────────────────
      if (group === 'antilink') {
        if (sub === 'enable') {
          cfg.protection.antilink = true;
          setGuildConfig(gid, 'protection', cfg.protection);
          return reply(i, new EmbedBuilder()
            .setTitle('✅ Anti-Link مفعّل')
            .setDescription('أي رابط يُنشر من غير المشرفين سيُحذف تلقائياً.')
            .setColor(Colors.Green));
        } else {
          cfg.protection.antilink = false;
          setGuildConfig(gid, 'protection', cfg.protection);
          return reply(i, em('🔴 Anti-Link معطّل', 'تم تعطيل حماية الروابط.', Colors.Red));
        }
      }

      // ── antiraid ───────────────────────────────────────────────────────
      if (group === 'antiraid') {
        if (sub === 'enable') {
          cfg.protection.antiraid          = true;
          cfg.protection.antiraid_limit    = i.options.getInteger('joins')   || 5;
          cfg.protection.antiraid_interval = i.options.getInteger('seconds') || 10;
          setGuildConfig(gid, 'protection', cfg.protection);
          return reply(i, new EmbedBuilder()
            .setTitle('✅ Anti-Raid مفعّل')
            .setDescription(`الإجراء عند **${cfg.protection.antiraid_limit}** انضمام خلال **${cfg.protection.antiraid_interval}** ثانية.\nالإجراء: رفع التحقق إلى الأعلى تلقائياً + إشعار في لوق.`)
            .setColor(Colors.Green));
        } else {
          cfg.protection.antiraid = false;
          setGuildConfig(gid, 'protection', cfg.protection);
          // Reset verification if it was raised
          try { await i.guild.setVerificationLevel(1); } catch {}
          return reply(i, em('🔴 Anti-Raid معطّل', 'تم تعطيل حماية الريد وتم إعادة مستوى التحقق.', Colors.Red));
        }
      }
    },
  },
];
