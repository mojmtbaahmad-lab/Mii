require('dotenv').config();
const { Client, GatewayIntentBits, Partials, Collection, REST, Routes } = require('discord.js');
const fs   = require('fs');
const path = require('path');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildBans,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.GuildMember, Partials.Reaction, Partials.User,
  ],
});

// ── Load Commands (recursive) ─────────────────────────────────────────────
client.commands = new Collection();
const cmdJSON   = [];

function loadCommandsFromDir(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      loadCommandsFromDir(fullPath);
    } else if (entry.name.endsWith('.js') && entry.name !== 'help.js') {
      try {
        const cmds = require(fullPath);
        if (!Array.isArray(cmds)) continue;
        cmds.forEach(cmd => {
          if (!cmd?.data?.name) return;
          client.commands.set(cmd.data.name, cmd);
          cmdJSON.push(cmd.data.toJSON());
        });
      } catch (err) {
        console.error('[CMD ERROR] Failed to load ' + entry.name + ':', err.message);
      }
    }
  }
}

loadCommandsFromDir(path.join(__dirname, 'src', 'commands'));

// Load help last (needs all commands loaded)
try {
  const helpCmds = require(path.join(__dirname, 'src', 'commands', 'help.js'));
  helpCmds.forEach(cmd => {
    if (!cmd?.data?.name) return;
    client.commands.set(cmd.data.name, cmd);
    cmdJSON.push(cmd.data.toJSON());
  });
} catch (err) {
  console.error('[CMD ERROR] Failed to load help.js:', err.message);
}

console.log('[INFO] Loaded ' + client.commands.size + ' commands');

// ── Auto Deploy ────────────────────────────────────────────────────────────
async function deployCommands() {
  try {
    const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
    if (process.env.GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID), { body: cmdJSON });
      console.log('[DEPLOY] ' + cmdJSON.length + ' commands deployed to guild (instant)');
    } else {
      await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: cmdJSON });
      console.log('[DEPLOY] ' + cmdJSON.length + ' commands deployed globally');
    }
  } catch (err) {
    console.error('[DEPLOY ERROR]', err.message);
  }
}

// ── Load Events ────────────────────────────────────────────────────────────
const eventsDir = path.join(__dirname, 'src', 'events');
fs.readdirSync(eventsDir)
  .filter(f => f.endsWith('.js') && f !== 'ticketHelper.js')
  .forEach(file => {
    try {
      const exported = require(path.join(eventsDir, file));
      const events   = Array.isArray(exported) ? exported : [exported];
      events.forEach(event => {
        if (event.once) client.once(event.name, (...args) => event.execute(client, ...args));
        else            client.on(event.name,   (...args) => event.execute(client, ...args));
      });
    } catch (err) {
      console.error('[EVENT ERROR] Failed to load ' + file + ':', err.message);
    }
  });

client.on('error', err => console.error('[CLIENT ERROR]', err));
process.on('unhandledRejection', err => console.error('[UNHANDLED]', err));

(async () => {
  await deployCommands();
  await client.login(process.env.TOKEN);
})();
