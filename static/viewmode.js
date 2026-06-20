// =============================================
// VIEW MODE TOGGLE - Redirect based approach
// =============================================
// Single mode: render chart.html with grid_no dropdown
// Multi mode:  redirect to /tv page showing all grids in a layout
// =============================================

function onViewModeToggle(isMulti) {
    if (isMulti) {
        // Redirect to /tv multi-layout page with current params
        const params = new URLSearchParams(window.location.search);
        const lid = savedLayoutID || window.wsConfig?.layout_id || params.get('layout_id');
        const uid = user_id || window.wsConfig?.user_id || params.get('id');
        const lf = savedLayoutFormat || window.wsConfig?.layout_format || params.get('layout_format') || '1x1';

        let tvUrl = `/tv?layout_id=${encodeURIComponent(lid)}&id=${encodeURIComponent(uid)}&layout_format=${encodeURIComponent(lf)}`;

        // Also pass the port if available
        const port = window.wsConfig?.port || params.get('port');
        if (port) tvUrl += `&port=${encodeURIComponent(port)}`;

        console.log('🔄 Redirecting to multi-layout view:', tvUrl);
        window.location.href = tvUrl;
    } else {
        // Stay in single mode - no action needed
        console.log('📊 Staying in single chart mode');
    }
}



console.log('🔀 View mode manager loaded');
