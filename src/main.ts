document.addEventListener('DOMContentLoaded', async () => {
    if (new URLSearchParams(window.location.search).get('preview') === 'entity-ui') {
        const { showEntityInfoPreview } = await import('./preview/entityInfoPreview');
        showEntityInfoPreview(document.getElementById('app')!);
    } else {
        const { default: StartGame } = await import('./game/main');
        StartGame('game-container');
    }
});
