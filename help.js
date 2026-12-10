const {
  SlashCommandBuilder, EmbedBuilder,
  ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  ComponentType,
} = require('discord.js');

const CATEGORIES = [
  {
    id: 'moderation', label: 'الإشراف', emoji: '🌐', color: 0xed4245,
    description: 'الحظر والطرد والإسكات',
    commands: [
      { name: '/ban',     desc: 'حظر عضو من السيرفر نهائياً' },
      { name: '/unban',   desc: 'فك حظر عضو عن طريق الـ ID' },
      { name: '/kick',    desc: 'طرد عضو من السيرفر' },
      { name: '/mute',    desc: 'إسكات عضو لمدة محددة' },
      { name: '/unmute',  desc: 'فك إسكات عضو' },
      { name: '/banlist', desc: 'قائمة الأعضاء المحظورين' },
    ],
  },
  {
    id: 'warnings', label: 'التحذيرات', emoji: '🚫', color: 0xfee75c,
    description: 'التحذيرات وسجل المشرفين',
    commands: [
      { name: '/warn',   desc: 'إدارة التحذيرات — add / list / clear / remove' },
      { name: '/modlog', desc: 'سجل الإجراءات — view / note / clear' },
    ],
  },
  {
    id: 'messages', label: 'الرسائل', emoji: '📝', color: 0x3498db,
    description: 'حذف وإدارة الرسائل',
    commands: [
      { name: '/clear',     desc: 'حذف رسائل بفلاتر متعددة' },
      { name: '/clearuser', desc: 'حذف رسائل عضو معين' },
    ],
  },
  {
    id: 'channels', label: 'الرومات', emoji: '📁', color: 0x2ecc71,
    description: 'إدارة الرومات والأقسام',
    commands: [
      { name: '/lock',           desc: 'قفل قناة — منع الإرسال' },
      { name: '/unlock',         desc: 'فتح قناة مقفولة' },
      { name: '/hide',           desc: 'إخفاء قناة عن الأعضاء' },
      { name: '/unhide',         desc: 'إظهار قناة مخفية' },
      { name: '/slowmode',       desc: 'تفعيل السلو مود بالثواني' },
      { name: '/createchannel',  desc: 'إنشاء قناة نصية جديدة' },
      { name: '/createvc',       desc: 'إنشاء قناة صوتية جديدة' },
      { name: '/deletechannel',  desc: 'حذف قناة' },
      { name: '/createcategory', desc: 'إنشاء قسم (Category)' },
      { name: '/renamechannel',  desc: 'تغيير اسم قناة' },
      { name: '/settopic',       desc: 'تغيير وصف القناة' },
    ],
  },
  {
    id: 'roles', label: 'الرتب', emoji: '🎭', color: 0x9b59b6,
    description: 'إدارة الرتب والأدوار',
    commands: [
      { name: '/role', desc: 'إدارة الرتب — add / remove / create / delete / all / info / members' },
    ],
  },
  {
    id: 'voice', label: 'الصوت', emoji: '🔊', color: 0x1abc9c,
    description: 'إدارة القنوات الصوتية',
    commands: [
      { name: '/vmove',      desc: 'نقل عضو لقناة صوتية أخرى' },
      { name: '/vkick',      desc: 'فصل عضو من القناة الصوتية' },
      { name: '/vmuteall',   desc: 'إسكات الجميع في قناتك الصوتية' },
      { name: '/vunmuteall', desc: 'فك إسكات الجميع في قناتك الصوتية' },
    ],
  },
  {
    id: 'info', label: 'المعلومات', emoji: '📊', color: 0x5865f2,
    description: 'معلومات السيرفر والأعضاء',
    commands: [
      { name: '/serverinfo',  desc: 'معلومات كاملة عن السيرفر' },
      { name: '/userinfo',    desc: 'معلومات تفصيلية عن عضو' },
      { name: '/avatar',      desc: 'عرض صورة عضو بالحجم الكامل' },
      { name: '/banner',      desc: 'عرض بانر عضو' },
      { name: '/servericon',  desc: 'صورة السيرفر' },
      { name: '/serverbanner',desc: 'بانر السيرفر' },
      { name: '/membercount', desc: 'إحصائيات أعضاء السيرفر' },
      { name: '/invite',      desc: 'إنشاء رابط دعوة دائم' },
      { name: '/invites',     desc: 'عرض دعوات عضو' },
      { name: '/ping',        desc: 'سرعة استجابة البوت' },
      { name: '/uptime',      desc: 'مدة تشغيل البوت' },
      { name: '/nick',        desc: 'تغيير لقب عضو' },
      { name: '/resetnick',   desc: 'إعادة لقب عضو لاسمه الأصلي' },
    ],
  },
  {
    id: 'tickets', label: 'التكتات', emoji: '🎫', color: 0x5865f2,
    description: 'نظام تذاكر الدعم الفني',
    commands: [
      { name: '/ticketpanel',       desc: 'إرسال بانل التذاكر' },
      { name: '/ticketoption',      desc: 'إدارة خيارات البانل — add / remove' },
      { name: '/ticketmember',      desc: 'إضافة أو إزالة عضو من التذكرة — add / remove' },
      { name: '/setticketrole',     desc: 'تحديد رتبة الدعم الفني' },
      { name: '/setticketcategory', desc: 'تحديد قسم التذاكر' },
      { name: '/setticketlog',      desc: 'قناة حفظ سجل التذاكر' },
      { name: '/renameticket',      desc: 'تغيير اسم قناة التذكرة' },
      { name: '/closeticket',       desc: 'إغلاق التذكرة مع حفظ السجل' },
      { name: '/ticketstats',       desc: 'إحصائيات نظام التذاكر' },
    ],
  },
  {
    id: 'giveaway', label: 'القيف اوي', emoji: '🎉', color: 0xf1c40f,
    description: 'نظام السحوبات التفاعلي',
    commands: [
      { name: '/gstart',  desc: 'بدء سحب جديد' },
      { name: '/gend',    desc: 'إنهاء سحب مبكراً' },
      { name: '/greroll', desc: 'إعادة السحب على فائز جديد' },
      { name: '/gpause',  desc: 'إيقاف سحب مؤقتاً' },
      { name: '/gresume', desc: 'استئناف سحب متوقف' },
      { name: '/gedit',   desc: 'تعديل سحب نشط' },
      { name: '/glist',   desc: 'عرض جميع السحوبات النشطة' },
      { name: '/ginfo',   desc: 'تفاصيل كاملة عن سحب' },
    ],
  },
  {
    id: 'broadcast', label: 'البرودكاست', emoji: '📡', color: 0xe74c3c,
    description: 'إرسال رسائل جماعية بالخاص',
    commands: [
      { name: '/bc',       desc: 'برودكاست بالخاص لجميع الأعضاء' },
      { name: '/obc',      desc: 'برودكاست للأونلاين فقط' },
      { name: '/bcspeed',  desc: 'ضبط سرعة الإرسال' },
      { name: '/bcreport', desc: 'تقرير آخر برودكاست' },
    ],
  },
  {
    id: 'protection', label: 'الحماية', emoji: '🛡️', color: 0x2ecc71,
    description: 'أنظمة الحماية التلقائية',
    commands: [
      { name: '/setantispam',     desc: 'حماية من سبام الرسائل' },
      { name: '/setantimentions', desc: 'حماية من الذكر المفرط' },
      { name: '/setantilink',     desc: 'حماية من نشر الروابط' },
      { name: '/setantiraid',     desc: 'حماية من الريد (انضمام جماعي)' },
      { name: '/protection',      desc: 'إدارة شاملة لأنظمة الحماية' },
      { name: '/protstatus',      desc: 'عرض حالة أنظمة الحماية' },
      { name: '/protunlock',      desc: 'فتح القنوات بعد قفل Anti-Raid' },
    ],
  },
  {
    id: 'config', label: 'الإعدادات', emoji: '⚙️', color: 0x95a5a6,
    description: 'إعدادات البوت للسيرفر',
    commands: [
      { name: '/setlog',          desc: 'تحديد قناة اللوق' },
      { name: '/disablelog',      desc: 'تعطيل سجل الأحداث' },
      { name: '/setwelcome',      desc: 'تفعيل رسالة الترحيب' },
      { name: '/setwelcomemsg',   desc: 'تغيير نص رسالة الترحيب' },
      { name: '/testwelcome',     desc: 'اختبار رسالة الترحيب' },
      { name: '/disablewelcome',  desc: 'تعطيل رسائل الترحيب' },
      { name: '/setautorole',     desc: 'رتبة تُعطى تلقائياً عند الانضمام' },
      { name: '/disableautorole', desc: 'تعطيل الرتبة التلقائية' },
    ],
  },
  {
    id: 'cmdrole', label: 'صلاحيات الأوامر', emoji: '🔐', color: 0x7289da,
    description: 'تخصيص رتبة لكل أمر',
    commands: [
      { name: '/cmdrole', desc: 'إدارة صلاحيات الأوامر — set / add / remove / reset / resetall / view / list / browse' },
    ],
  },
];

// ── Count total (should equal 77 including /help itself)
// CATEGORIES total + /help = real commands

function buildHomeEmbed(guild) {
  const total = CATEGORIES.reduce((s, c) => s + c.commands.length, 0) + 1; // +1 for /help
  return new EmbedBuilder()
    .setTitle('📋 مركز المساعدة')
    .setDescription([
      '**اختر قسماً من القائمة أدناه لعرض أوامره.**',
      '',
      `📦 **إجمالي الأوامر:** ${total}`,
      `📂 **الأقسام:** ${CATEGORIES.length}`,
      '',
      CATEGORIES.map(c => `${c.emoji} **${c.label}** — ${c.description}`).join('\n'),
    ].join('\n'))
    .setColor(0x5865f2)
    .setThumbnail(guild.iconURL())
    .setFooter({ text: guild.name })
    .setTimestamp();
}

function buildCategoryEmbed(cat, guild) {
  const lines = cat.commands.map(cmd =>
    `> \`${cmd.name}\`\n> ╰ ${cmd.desc}`
  ).join('\n\n');
  return new EmbedBuilder()
    .setTitle(`${cat.emoji} ${cat.label}`)
    .setDescription(lines)
    .setColor(cat.color)
    .setFooter({ text: `${cat.commands.length} أوامر • ${guild.name}` })
    .setTimestamp();
}

function buildSelectMenu() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('help_menu')
    .setPlaceholder('📋 اختر قسماً...')
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel('الرئيسية').setDescription('القائمة الرئيسية').setEmoji('🏠').setValue('home'),
      ...CATEGORIES.map(c =>
        new StringSelectMenuOptionBuilder()
          .setLabel(c.label).setDescription(c.description).setEmoji(c.emoji).setValue(c.id)
      )
    );
  return new ActionRowBuilder().addComponents(menu);
}

module.exports = [
  {
    data: new SlashCommandBuilder()
      .setName('help')
      .setDescription('📋 عرض قائمة المساعدة التفاعلية'),

    async execute(i) {
      const row = buildSelectMenu();
      await i.reply({ embeds: [buildHomeEmbed(i.guild)], components: [row] });

      const collector = i.channel.createMessageComponentCollector({
        componentType: ComponentType.StringSelect,
        time: 180_000,
        filter: s => s.user.id === i.user.id && s.customId === 'help_menu',
      });

      collector.on('collect', async sel => {
        const val   = sel.values[0];
        const embed = val === 'home'
          ? buildHomeEmbed(i.guild)
          : buildCategoryEmbed(CATEGORIES.find(c => c.id === val), i.guild);
        await sel.update({ embeds: [embed], components: [row] });
      });

      collector.on('end', () => i.editReply({ components: [] }).catch(() => {}));
    },
  },
];
