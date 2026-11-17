
document.addEventListener('DOMContentLoaded', () => {
    const signupForm = document.getElementById('signupForm');

    if (!signupForm) return;

    // Password confirmation
    const password = document.getElementById('memberPassword');
    const confirmPassword = document.getElementById('confirmPassword');
    const message = document.getElementById('passwordMessage');

    signupForm.addEventListener('submit', (event) => {
        if (password.value !== confirmPassword.value) {
            event.preventDefault();

            message.textContent = 'Passwords do not match.';
            message.style.color = '#dc3545';

            confirmPassword.focus();
        }
    });

    confirmPassword.addEventListener('input', () => {
        if (confirmPassword.value === '') {
            message.textContent = '';
        } else if (password.value === confirmPassword.value) {
            message.textContent = 'Passwords match.';
            message.style.color = '#198754';
        } else {
            message.textContent = 'Passwords do not match.';
            message.style.color = '#dc3545';
        }
    });

    // Image preview
    const imageInput = document.getElementById('memberImage');
    const imagePreview = document.getElementById('imagePreview');
    const placeholder = document.getElementById('uploadPlaceholder');

    imageInput.addEventListener('change', () => {
        const file = imageInput.files[0];

        if (!file) return;

        if (!file.type.startsWith('image/')) {
            alert('Please select an image file.');
            imageInput.value = '';
            return;
        }

        const imageUrl = URL.createObjectURL(file);

        imagePreview.src = imageUrl;
        imagePreview.style.display = 'block';
        placeholder.style.display = 'none';
    });
});
