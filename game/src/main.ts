document.addEventListener('DOMContentLoaded', async () => {
    if (new URLSearchParams(window.location.search).get('preview') === 'entity-ui') {
        const { showEntityInfoPreview } = await import('./preview/entityInfoPreview');
        showEntityInfoPreview(document.getElementById('app')!);
    } else {
        const { getRoomFromUrl, initMultiplayer } = await import('./game/net/session')
        const room = getRoomFromUrl()
        const session = await initMultiplayer()
        if (room && !session) return
        if (session) {
            const { waitInLobby } = await import('./game/ui/MatchLobby')
            await waitInLobby(session)
        }
        const { default: StartGame } = await import('./game/main');
        StartGame('game-container');
    }
});
