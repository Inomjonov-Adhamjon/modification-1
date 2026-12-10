document.addEventListener('DOMContentLoaded', () => {
    const rows = [...document.querySelectorAll('.coupons-table tbody tr[data-search]')];
    const statusFilter = document.querySelector('#coupon-status-filter');
    const searchInput = document.querySelector('#coupon-search');
    const resultsCount = document.querySelector('#coupon-results-count');

    const filterCoupons = () => {
        const status = statusFilter.value;
        const search = searchInput.value.trim().toLowerCase();
        let visibleCount = 0;
        rows.forEach((row) => {
            const visible = (!status || row.dataset.status === status)
                && (!search || row.dataset.search.includes(search));
            row.hidden = !visible;
            if (visible) visibleCount += 1;
        });
        if (resultsCount) resultsCount.textContent = `Showing ${visibleCount} of ${rows.length} coupons`;
    };

    statusFilter.addEventListener('change', filterCoupons);
    searchInput.addEventListener('input', filterCoupons);

    document.querySelectorAll('.coupon-status[data-coupon-id]').forEach((select) => {
        select.addEventListener('change', async () => {
            const previousStatus = select.dataset.currentStatus;
            const nextStatus = select.value;
            select.disabled = true;
            try {
                const response = await fetch(`/admin/coupon/${encodeURIComponent(select.dataset.couponId)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ couponStatus: nextStatus }),
                });
                if (!response.ok) throw new Error('Unable to update coupon status.');

                select.dataset.currentStatus = nextStatus;
                select.className = `product-status coupon-status coupon-status--${nextStatus.toLowerCase()}`;
                select.closest('tr').dataset.status = nextStatus.toLowerCase();
                if (nextStatus === 'INACTIVE') {
                    select.closest('tr').querySelector('.coupon-edit-button').disabled = true;
                    select.disabled = true;
                } else {
                    select.disabled = false;
                }
                filterCoupons();
            } catch (error) {
                select.value = previousStatus;
                select.disabled = false;
                window.alert('Could not update this coupon status. Please try again.');
            }
        });
    });

    const dialog = document.querySelector('#coupon-edit-dialog');
    const form = document.querySelector('#coupon-edit-form');
    const errorMessage = dialog.querySelector('.product-edit-dialog__error');
    const typeField = form.elements.discountType;
    const valueField = form.elements.discountValue;
    let editingCouponId = '';

    const updateDiscountField = () => {
        const isFreeShipping = typeField.value === 'FREE_SHIPPING';
        valueField.disabled = isFreeShipping;
        if (isFreeShipping) valueField.value = '0';
    };
    const toLocalDateTime = (timestamp) => {
        const date = new Date(Number(timestamp));
        date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
        return date.toISOString().slice(0, 16);
    };
    typeField.addEventListener('change', updateDiscountField);

    document.querySelectorAll('.coupon-edit-button').forEach((button) => {
        button.addEventListener('click', () => {
            editingCouponId = button.dataset.couponId;
            form.elements.couponName.value = button.dataset.name;
            form.elements.couponDesc.value = button.dataset.description;
            form.elements.couponCode.value = button.dataset.code;
            typeField.value = button.dataset.type;
            valueField.value = button.dataset.value;
            form.elements.minimumOrderAmount.value = button.dataset.minimum;
            form.elements.startDate.value = toLocalDateTime(button.dataset.start);
            form.elements.expiryDate.value = toLocalDateTime(button.dataset.expiry);
            form.elements.usageLimit.value = button.dataset.limit;
            updateDiscountField();
            errorMessage.hidden = true;
            dialog.showModal();
        });
    });

    dialog.querySelector('.coupon-edit-cancel').addEventListener('click', () => dialog.close());

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const saveButton = form.querySelector('.product-edit-save');
        const data = new FormData(form);
        const payload = {
            couponName: data.get('couponName'),
            couponDesc: data.get('couponDesc'),
            couponCode: data.get('couponCode'),
            discountType: data.get('discountType'),
            discountValue: data.get('discountType') === 'FREE_SHIPPING' ? 0 : Number(data.get('discountValue')),
            minimumOrderAmount: Number(data.get('minimumOrderAmount')),
            startDate: new Date(data.get('startDate')).toISOString(),
            expiryDate: new Date(data.get('expiryDate')).toISOString(),
            usageLimit: Number(data.get('usageLimit')),
        };
        saveButton.disabled = true;
        errorMessage.hidden = true;
        try {
            const response = await fetch(`/admin/coupon/${encodeURIComponent(editingCouponId)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!response.ok) throw new Error('Unable to update coupon.');
            window.location.reload();
        } catch (error) {
            errorMessage.textContent = 'Could not save changes. Check the fields and try again.';
            errorMessage.hidden = false;
        } finally {
            saveButton.disabled = false;
        }
    });
});
