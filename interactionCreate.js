const {
  Colors, PermissionFlagsBits, EmbedBuilder, ChannelType,
} = require('discord.js');
const { em }              = require('../utils/embed');
const { ticketPanels, activeGiveaways } = require('../utils/state');
const { getGuildConfig, checkCmdRole } = require('../utils/storage');
const { buildSelectMenu, mainRow, closeConfirmRow, ticketCounter } = require('./ticketHelper');
const { buildEmbed, giveawayRow, endGiveaway } = require('./giveawayHelper');

// ── Transcript builder ────────────────────────────────────────────────────
async function buildTranscript(channel) {
  const lines  = [];
  let   before = null;

  // Fetch up to 500 messages
  while (true) {
    const opts = { limit: 100 };
    if (before) opts.before = before;
    const batch = await channel.messages.fetch(opts).catch(() => null);
    if (!batch || !batch.size) break;
    batch.forEach(msg => {
      lines.push(`[${new Date(msg.createdTimestamp).toLocaleString('ar')}] ${msg.author.tag}: ${msg.content || '(attachment/embed)'}`);
    });
    if (batch.size < 100) break;
    before = batch.last().id;
  }

  return lines.reverse().join('\n') || '(No messages)';
}

// ─────────────────────────────────────────────────────────────────────────
module.exports = {
  name: 'interactionCreate',

  async execute(client, interaction) {

    // ── AUTOCOMPLETE ────────────────────────────────────────────────────────
    if (interaction.isAutocomplete()) {
      const cmd = client.commands.get(interaction.commandName);
      if (cmd?.autocomplete) {
        try { await cmd.autocomplete(interaction); } catch {}
      }
      return;
    }

    // ── SLASH COMMANDS ──────────────────────────────────────────────────────
    if (interaction.isChatInputCommand()) {
      const cmd = client.commands.get(interaction.commandName);
      if (!cmd) return;

      // ── Check custom command role override ────────────────────────────────
      const roleCheck = checkCmdRole(interaction.guild.id, interaction.member, interaction.commandName);
      if (!roleCheck.allowed) {
        const errEmbed = new EmbedBuilder()
          .setTitle('🔐 غير مصرح')
          .setDescription([
            `لا يمكنك استخدام \`/${interaction.commandName}\`.`,
            '',
            `**الرتب المطلوبة:** ${roleCheck.reason}`,
          ].join('\n'))
          .setColor(0xed4245);
        return interaction.reply({ embeds: [errEmbed], ephemeral: true });
      }

      try {
        await cmd.execute(interaction);
      } catch (err) {
        console.error(`[CMD ERROR] /${interaction.commandName}:`, err);
        const msg = err.message?.slice(0, 500) || 'Unknown error';
        const errEmbed = em('❌ Error', `\`\`\`${msg}\`\`\``, Colors.Red);
        if (interaction.replied || interaction.deferred)
          interaction.followUp({ embeds: [errEmbed], ephemeral: true }).catch(() => {});
        else
          interaction.reply({ embeds: [errEmbed], ephemeral: true }).catch(() => {});
      }
      return;
    }

    // ── SELECT MENU — TICKET OPEN ───────────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith('ticket_open:')) {
      const topic  = interaction.values[0];
      const guild  = interaction.guild;
      const user   = interaction.user;

      const cfg         = getGuildConfig(guild.id);
      const supportRole = cfg.ticket_support_role;
      const catId       = cfg.ticket_category;

      // Build ticket channel name with counter
      const num      = ticketCounter(guild.id);
      const chName   = `ticket-${num}`;

      // Check duplicate (same user with open ticket)
      const existingByUser = guild.channels.cache.find(c =>
        c.topic?.includes(user.id) && c.name.startsWith('ticket-') && c.type === ChannelType.GuildText
      );
      if (existingByUser)
        return interaction.reply({ content: `لديك تذكرة مفتوحة بالفعل: <#${existingByUser.id}>`, ephemeral: true });

      // Category
      let cat = catId ? guild.channels.cache.get(catId) : null;
      if (!cat) cat = guild.channels.cache.find(c => c.name === '🎫 Tickets' && c.type === ChannelType.GuildCategory);
      if (!cat) cat = await guild.channels.create({ name: '🎫 Tickets', type: ChannelType.GuildCategory });

      const overwrites = [
        { id: guild.id,       deny:  [PermissionFlagsBits.ViewChannel] },
        { id: user.id,        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks] },
        { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] },
      ];
      if (supportRole) {
        overwrites.push({
          id:    supportRole,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.AttachFiles],
        });
      }

      const ticketCh = await guild.channels.create({
        name:   chName,
        type:   ChannelType.GuildText,
        parent: cat.id,
        topic:  `Ticket #${num} | ${user.tag} (${user.id}) | موضوع: ${topic} | مفتوح`,
        permissionOverwrites: overwrites,
      });

      // Embed
      const embed = new EmbedBuilder()
        .setTitle(`🎫 تذكرة #${num}`)
        .setDescription([
          `مرحباً <@${user.id}> 👋`,
          '',
          `> **الموضوع:** ${topic}`,
          '',
          '📝 اشرح مشكلتك بالتفصيل وسيرد عليك فريق الدعم قريباً.',
          '🔒 اضغط **إغلاق** عند انتهاء المشكلة.',
        ].join('\n'))
        .setColor(0x5865f2)
        .setThumbnail(user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: '👤 العضو',   value: `<@${user.id}>`,    inline: true },
          { name: '📋 الموضوع', value: topic,              inline: true },
          { name: '🆔 الرقم',  value: `#${num}`,          inline: true },
          { name: '📅 فُتحت',  value: `<t:${Math.floor(Date.now()/1000)}:R>`, inline: true },
        )
        .setFooter({ text: guild.name, iconURL: guild.iconURL() || undefined })
        .setTimestamp();

      // Mention OUTSIDE embed
      const content = [
        supportRole ? `<@&${supportRole}>` : '',
        `<@${user.id}>`,
      ].filter(Boolean).join(' ');

      await ticketCh.send({
        content,
        embeds:     [embed],
        components: [mainRow(ticketCh.id)],
      });

      return interaction.reply({ content: `✅ تم فتح تذكرتك: <#${ticketCh.id}>`, ephemeral: true });
    }

    // ── BUTTON — TICKET CLOSE (initial confirm prompt) ─────────────────────
    if (interaction.isButton() && interaction.customId.startsWith('ticket_close:')) {
      const ticketId = interaction.customId.split(':')[1];
      if (interaction.channel.id !== ticketId)
        return interaction.reply({ content: 'خطأ في معرف التذكرة.', ephemeral: true });

      const cfg     = getGuildConfig(interaction.guild.id);
      const sr      = cfg.ticket_support_role;
      const canClose =
        interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels) ||
        (sr && interaction.member.roles.cache.has(sr)) ||
        interaction.channel.topic?.includes(interaction.user.id);

      if (!canClose)
        return interaction.reply({ content: 'ليس لديك صلاحية لإغلاق هذه التذكرة.', ephemeral: true });

      return interaction.reply({
        embeds: [new EmbedBuilder()
          .setTitle('🔒 تأكيد إغلاق التذكرة')
          .setDescription('سيتم حفظ سجل المحادثة وإرساله في قناة اللوق.\nهل تريد الإغلاق؟')
          .setColor(Colors.Red)
        ],
        components: [closeConfirmRow(ticketId)],
        ephemeral: true,
      });
    }

    // ── BUTTON — TICKET CLOSE CONFIRM ─────────────────────────────────────
    if (interaction.isButton() && interaction.customId.startsWith('ticket_close_confirm:')) {
      const ticketId = interaction.customId.split(':')[1];
      const ch = interaction.guild.channels.cache.get(ticketId);
      if (!ch) return interaction.update({ content: 'القناة غير موجودة.', components: [], embeds: [] });

      await interaction.update({ content: '⏳ جاري حفظ السجل وإغلاق التذكرة...', components: [], embeds: [] });

      // Build transcript
      const cfg     = getGuildConfig(interaction.guild.id);
      const logChId = cfg.ticket_log_channel;

      // Extract info from topic
      const topic   = ch.topic || '';
      const num     = ch.name.replace('ticket-', '');
      const userMatch = topic.match(/\((\d{17,20})\)/);
      const userId    = userMatch?.[1] || 'unknown';

      const transcript = await buildTranscript(ch);
      const buf        = Buffer.from(transcript, 'utf-8');

      const logEmbed = new EmbedBuilder()
        .setTitle(`🔒 تذكرة #${num} مُغلقة`)
        .setDescription([
          `**العضو:** <@${userId}>`,
          `**الموضوع:** ${topic.match(/موضوع: (.+?) \|/)?.[1] || 'غير محدد'}`,
          `**أُغلقت بواسطة:** <@${interaction.user.id}>`,
          `**تاريخ الإغلاق:** <t:${Math.floor(Date.now()/1000)}:F>`,
        ].join('\n'))
        .setColor(0x2b2d31)
        .setTimestamp();

      if (logChId) {
        const logCh = interaction.guild.channels.cache.get(logChId);
        if (logCh) {
          await logCh.send({
            embeds: [logEmbed],
            files:  [{ attachment: buf, name: `transcript-${num}.txt` }],
          }).catch(() => {});
        }
      }

      // Announce in ticket before deleting
      await ch.send({ embeds: [new EmbedBuilder()
        .setDescription(`🔒 أُغلقت التذكرة بواسطة <@${interaction.user.id}>. سيتم حذفها خلال 5 ثوانٍ...`)
        .setColor(Colors.Red)
      ]}).catch(() => {});

      setTimeout(() => ch.delete().catch(() => {}), 5000);
      return;
    }

    // ── BUTTON — TICKET CLOSE CANCEL ──────────────────────────────────────
    if (interaction.isButton() && interaction.customId === 'ticket_close_cancel') {
      return interaction.update({ content: '❌ تم إلغاء الإغلاق.', components: [], embeds: [] });
    }

    // ── BUTTON — TICKET CLAIM ──────────────────────────────────────────────
    if (interaction.isButton() && interaction.customId.startsWith('ticket_claim:')) {
      const cfg = getGuildConfig(interaction.guild.id);
      const sr  = cfg.ticket_support_role;
      const canClaim =
        interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels) ||
        (sr && interaction.member.roles.cache.has(sr));

      if (!canClaim)
        return interaction.reply({ content: 'فقط فريق الدعم يمكنه استلام التذاكر.', ephemeral: true });

      await interaction.channel.send({ embeds: [new EmbedBuilder()
        .setDescription(`✋ <@${interaction.user.id}> استلم هذه التذكرة وسيتولى المتابعة.`)
        .setColor(0x57f287)
        .setTimestamp()
      ]});

      // Disable the claim button
      try {
        const orig = interaction.message;
        const rows = orig.components.map(row => {
          const r = row.toJSON();
          r.components = r.components.map(btn => {
            if (btn.custom_id === interaction.customId) return { ...btn, disabled: true, label: `✋ ${interaction.user.username}` };
            return btn;
          });
          return r;
        });
        await orig.edit({ components: rows });
      } catch {}

      return interaction.reply({ content: '✅ تم استلام التذكرة.', ephemeral: true });
    }

    // ── BUTTON — TICKET LOCK/UNLOCK ───────────────────────────────────────
    if (interaction.isButton() && interaction.customId.startsWith('ticket_lock:')) {
      const cfg = getGuildConfig(interaction.guild.id);
      const sr  = cfg.ticket_support_role;
      const canManage =
        interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels) ||
        (sr && interaction.member.roles.cache.has(sr));
      if (!canManage)
        return interaction.reply({ content: 'فقط فريق الدعم يمكنه قفل التذاكر.', ephemeral: true });

      // Toggle lock state
      const topic  = interaction.channel.topic || '';
      const locked = topic.includes('🔐 مقفولة');
      const userMatch = topic.match(/\((\d{17,20})\)/);
      const userId = userMatch?.[1];

      if (userId) {
        await interaction.channel.permissionOverwrites.edit(userId, {
          SendMessages: locked ? true : false,
        });
      }

      // Update topic
      const newTopic = locked
        ? topic.replace('🔐 مقفولة', 'مفتوح')
        : topic.replace('مفتوح', '🔐 مقفولة');
      await interaction.channel.setTopic(newTopic).catch(() => {});

      await interaction.channel.send({ embeds: [new EmbedBuilder()
        .setDescription(locked
          ? `🔓 <@${interaction.user.id}> فتح التذكرة — يمكن الرد الآن.`
          : `🔐 <@${interaction.user.id}> قفل التذكرة مؤقتاً — لا يمكن الرد.`)
        .setColor(locked ? Colors.Green : Colors.Yellow)
        .setTimestamp()
      ]});

      return interaction.reply({ content: locked ? '🔓 تم فتح التذكرة.' : '🔐 تم قفل التذكرة.', ephemeral: true });
    }

    // ── BUTTON — GIVEAWAY ENTER ───────────────────────────────────────────
    if (interaction.isButton() && interaction.customId.startsWith('g_enter:')) {
      const msgId = interaction.customId.split(':')[1];
      const ga    = activeGiveaways.get(msgId);

      if (!ga) return interaction.reply({ content: '❌ هذا السحب لم يعد نشطاً.', ephemeral: true });
      if (ga.paused) return interaction.reply({ content: '⏸️ هذا السحب متوقف مؤقتاً. حاول لاحقاً.', ephemeral: true });

      // Check requirements
      if (ga.requiredRole && !interaction.member.roles.cache.has(ga.requiredRole))
        return interaction.reply({ content: `❌ تحتاج رتبة <@&${ga.requiredRole}> للمشاركة.`, ephemeral: true });

      if (ga.minAccountAge) {
        const ageMs = Date.now() - interaction.user.createdTimestamp;
        const ageDays = Math.floor(ageMs / 86400000);
        if (ageDays < ga.minAccountAge)
          return interaction.reply({ content: `❌ حسابك أقل من ${ga.minAccountAge} يوم. لا يمكنك المشاركة.`, ephemeral: true });
      }

      if (ga.maxEntries && ga.entries.length >= ga.maxEntries)
        return interaction.reply({ content: '❌ امتلأ السحب! لا يوجد أماكن متبقية.', ephemeral: true });

      const uid = interaction.user.id;
      if (ga.entries.includes(uid)) {
        ga.entries = ga.entries.filter(e => e !== uid);
        await interaction.reply({ content: '❌ تم سحب مشاركتك من السحب.', ephemeral: true });
      } else {
        ga.entries.push(uid);
        await interaction.reply({ content: '✅ تم تسجيلك في السحب! 🎉 حظاً موفقاً!', ephemeral: true });
      }

      // Update embed entry count
      try {
        const msg = await interaction.channel.messages.fetch(msgId);
        await msg.edit({ embeds: [buildEmbed(ga)] });
      } catch {}
      return;
    }


    // ── BUTTON — GIVEAWAY COUNT ───────────────────────────────────────────
    if (interaction.isButton() && interaction.customId.startsWith('g_count:')) {
      const msgId = interaction.customId.split(':')[1];
      const ga    = activeGiveaways.get(msgId);
      if (!ga) return interaction.reply({ content: 'السحب لم يعد نشطاً.', ephemeral: true });

      const inGiveaway = ga.entries.includes(interaction.user.id);
      return interaction.reply({
        embeds: [new EmbedBuilder()
          .setTitle('👥 المشاركون في السحب')
          .setDescription([
            `**الجائزة:** ${ga.prize}`,
            `**عدد المشاركين:** ${ga.entries.length}${ga.maxEntries?`/${ga.maxEntries}`:''}`,
            `**حالتك:** ${inGiveaway ? '✅ مشارك' : '❌ غير مشارك'}`,
          ].join('\n'))
          .setColor(inGiveaway ? Colors.Green : Colors.Red)
        ],
        ephemeral: true,
      });
    }
  },
};
