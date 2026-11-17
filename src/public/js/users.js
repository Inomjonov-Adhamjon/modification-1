document.addEventListener('DOMContentLoaded', () => {
    const rows = [...document.querySelectorAll('.users-table tbody tr[data-search]')];
    const statusFilter = document.querySelector('#status-filter');
    const searchInput = document.querySelector('#catalog-search');
    const resultsCount = document.querySelector('#results-count');

    const filterUsers = () => {
        const status = statusFilter.value;
        const search = searchInput.value.trim().toLowerCase();
        let visibleCount = 0;

        rows.forEach((row) => {
            const matches = (!status || row.dataset.status === status)
                && (!search || row.dataset.search.includes(search));
            row.hidden = !matches;
            if (matches) visibleCount += 1;
        });

        if (resultsCount) resultsCount.textContent = `Showing ${visibleCount} of ${rows.length} registered users`;
    };

    statusFilter.addEventListener('change', filterUsers);
    searchInput.addEventListener('input', filterUsers);

    document.querySelectorAll('.user-status[data-user-id]').forEach((select) => {
        select.addEventListener('change', async () => {
            const userId = select.dataset.userId;
            const previousStatus = select.dataset.currentStatus;
            const nextStatus = select.value;

            select.disabled = true;

            try {
                const response = await fetch('/admin/user/edit', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ _id: userId, memberStatus: nextStatus })
                });

                if (!response.ok) throw new Error('Unable to update member status.');

                select.dataset.currentStatus = nextStatus;
                select.className = `user-status member-status--${nextStatus.toLowerCase()}`;
            } catch (error) {
                select.value = previousStatus;
                window.alert('Could not update this user status. Please try again.');
            } finally {
                select.disabled = false;
            }
        });
    });
});
