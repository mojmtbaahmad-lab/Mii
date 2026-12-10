module.exports = {
  name: 'clientReady',
  once: true,

  execute(client) {
    console.log('[READY] Logged in as ' + client.user.tag);
    console.log('[READY] Serving ' + client.guilds.cache.size + ' guild(s)');
    console.log('[READY] ' + client.commands.size + ' commands loaded');
    client.user.setActivity('Watching the server', { type: 3 });
  },
};
