document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('preview') === 'entity-ui') {
        const { showEntityInfoPreview } = await import('./preview/entityInfoPreview');
        showEntityInfoPreview(document.getElementById('app')!);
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
