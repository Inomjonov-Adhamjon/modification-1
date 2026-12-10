document.addEventListener('DOMContentLoaded', () => {
    const rows = [...document.querySelectorAll('.products-table tbody tr[data-search]')];
    const categoryFilter = document.querySelector('#category-filter');
    const statusFilter = document.querySelector('#status-filter');
    const searchInput = document.querySelector('#catalog-search');
    const resultsCount = document.querySelector('#results-count');

    const filterProducts = () => {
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

        if (resultsCount) resultsCount.textContent = `Showing ${visibleCount} of ${rows.length} certified organic products`;
    };

    categoryFilter.addEventListener('change', filterProducts);
    statusFilter.addEventListener('change', filterProducts);
    searchInput.addEventListener('input', filterProducts);

    document.querySelectorAll('.product-status[data-product-id]').forEach((select) => {
        select.addEventListener('change', async () => {
            const productId = select.dataset.productId;
            const previousStatus = select.dataset.currentStatus;
            const nextStatus = select.value;

            select.disabled = true;

            try {
                const response = await fetch(`/admin/product/${encodeURIComponent(productId)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ productStatus: nextStatus })
                });

                if (!response.ok) throw new Error('Unable to update product status.');

                select.dataset.currentStatus = nextStatus;
                select.className = `product-status product-status--${nextStatus.toLowerCase()}`;
            } catch (error) {
                select.value = previousStatus;
                window.alert('Could not update the product status. Please try again.');
            } finally {
                select.disabled = false;
            }
        });
    });

    const editDialog = document.querySelector('#product-edit-dialog');
    const editForm = document.querySelector('#product-edit-form');
    const editError = editDialog?.querySelector('.product-edit-dialog__error');
    let editingProductId = '';

    document.querySelectorAll('.product-edit-button').forEach((button) => {
        button.addEventListener('click', () => {
            editingProductId = button.dataset.productId;
            editForm.elements.productName.value = button.dataset.name;
            editForm.elements.productPrice.value = button.dataset.price;
            editForm.elements.productLeftCount.value = button.dataset.stock;
            editForm.elements.productDesc.value = button.dataset.description;
            editForm.elements.couponId.value = button.dataset.couponId || '';
            [...editForm.elements.couponId.options].forEach((option) => {
                option.hidden = Boolean(option.value) && option.dataset.storeId !== button.dataset.storeId;
            });
            editError.hidden = true;
            editDialog.showModal();
        });
    });

    editDialog?.querySelector('.product-edit-cancel').addEventListener('click', () => editDialog.close());

    editForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const saveButton = editForm.querySelector('.product-edit-save');
        const formData = new FormData(editForm);
        const payload = {
            productName: formData.get('productName'),
            productPrice: Number(formData.get('productPrice')),
            productLeftCount: Number(formData.get('productLeftCount')),
            productDesc: formData.get('productDesc'),
            couponId: formData.get('couponId') || null,
        };
        saveButton.disabled = true;
        editError.hidden = true;

        try {
            const response = await fetch(`/admin/product/${encodeURIComponent(editingProductId)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!response.ok) throw new Error('Unable to update product.');
            window.location.reload();
        } catch (error) {
            editError.textContent = 'Could not save changes. Check the fields and try again.';
            editError.hidden = false;
        } finally {
            saveButton.disabled = false;
        }
    });
});
