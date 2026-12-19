document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('preview') === 'entity-ui') {
        const { showEntityInfoPreview } = await import('./preview/entityInfoPreview');
        showEntityInfoPreview(document.getElementById('app')!);
    } else if (params.has('replay')) {
        const { getReplayId, loadReplay, setReplay } = await import('./game/network/replay');
        const id = getReplayId();
        const data = id === null ? null : await loadReplay(id).catch(() => null);
        if (!data) {
            const app = document.getElementById('app')!;
            app.innerHTML = '<p style="padding:2em;color:#f8eed9;font:16px Segoe UI,Arial">Không tìm thấy replay. <a style="color:#e3b354" href="./">Về menu</a></p>';
        } else if (params.get('map') !== data.map) {
            // The game loads the map named in the address: the replay's.
            params.set('map', data.map);
            window.location.replace('?' + params.toString());
        } else {
            setReplay(data);
            const { default: StartGame } = await import('./game/main');
            StartGame('game-container');
        }
    } else if (params.has('history')) {
        const { showHistory } = await import('./game/ui/HistoryPage');
        await showHistory(document.getElementById('app')!);
    } else if (!params.has('map') && !params.has('online')) {
        // No game chosen yet: the main menu, without loading the game.
        const { showMainMenu } = await import('./game/ui/MainMenu');
        showMainMenu(document.getElementById('app')!);
    } else {
        const { default: StartGame } = await import('./game/main');
        StartGame('game-container');
    }
});
