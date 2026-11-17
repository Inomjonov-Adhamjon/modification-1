document.addEventListener('DOMContentLoaded', () => {
    const rows = [...document.querySelectorAll('.stores-table tbody tr[data-search]')];
    const categoryFilter = document.querySelector('#category-filter');
    const statusFilter = document.querySelector('#status-filter');
    const searchInput = document.querySelector('#catalog-search');
    const resultsCount = document.querySelector('#results-count');

    const filterStores = () => {
        const category = categoryFilter.value;
        const status = statusFilter.value;
        const search = searchInput.value.trim().toLowerCase();
        let visibleCount = 0;

        rows.forEach((row) => {
            const matches = (!category || row.dataset.category === category)
                && (!status || row.dataset.status === status)
                && (!search || row.dataset.search.includes(search));
            row.hidden = !matches;
            if (matches) visibleCount += 1;
        });

        if (resultsCount) resultsCount.textContent = `Showing ${visibleCount} of ${rows.length} registered stores`;
    };

    categoryFilter.addEventListener('change', filterStores);
    statusFilter.addEventListener('change', filterStores);
    searchInput.addEventListener('input', filterStores);

    document.querySelectorAll('.store-status[data-store-id]').forEach((select) => {
        select.addEventListener('change', async () => {
            const storeId = select.dataset.storeId;
            const previousStatus = select.dataset.currentStatus;
            const nextStatus = select.value;

            select.disabled = true;

            try {
                const response = await fetch('/admin/store/edit', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ _id: storeId, storeStatus: nextStatus })
                });

                if (!response.ok) throw new Error('Unable to update store status.');

                select.dataset.currentStatus = nextStatus;
                select.className = `store-status store-status--${nextStatus.toLowerCase()}`;
            } catch (error) {
                select.value = previousStatus;
                window.alert('Could not update this store status. Please try again.');
            } finally {
                select.disabled = false;
            }
        });
    });
});
