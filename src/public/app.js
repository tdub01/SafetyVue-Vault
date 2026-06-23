document.addEventListener('DOMContentLoaded', () => {
  const btnReveal = document.getElementById('btn-reveal');
  const btnCopy = document.getElementById('btn-copy');
  const btnDownload = document.getElementById('btn-download');
  const downloadDropdown = document.getElementById('download-dropdown');
  const toast = document.getElementById('toast');
  
  const revealCard = document.getElementById('reveal-card');
  const secretCard = document.getElementById('secret-card');
  const errorCard = document.getElementById('error-card');
  
  const secretValue = document.getElementById('secret-value');
  const errorTitle = document.getElementById('error-title');
  const errorDesc = document.getElementById('error-desc');

  let decryptedPlaintext = '';

  // Parse Secret ID from URL path: /secrets/:id
  const pathParts = window.location.pathname.split('/');
  const secretId = pathParts[pathParts.length - 1];

  // Regex to check if ID looks like a valid UUIDv4
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!secretId || !uuidRegex.test(secretId)) {
    showError('Link Invalid', 'This link is malformed or invalid. Please check the URL and try again.');
    return;
  }

  // Handle Reveal click
  btnReveal.addEventListener('click', async () => {
    // Show spinner & disable button
    btnReveal.disabled = true;
    const btnText = btnReveal.querySelector('.btn-text');
    const loader = btnReveal.querySelector('.loader');
    btnText.classList.add('hidden');
    loader.classList.remove('hidden');

    try {
      const response = await fetch(`/v1/secrets/${secretId}/reveal`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        
        // Populate secret
        decryptedPlaintext = data.plaintext;
        secretValue.textContent = data.plaintext;
        
        // Transition card
        transitionCard(revealCard, secretCard);
      } else {
        let errorMessage = 'This secret has already been revealed, or the link has expired.';
        let errorHeading = 'Secret Unavailable';

        try {
          const errData = await response.json();
          if (errData.error) {
            errorMessage = errData.error;
          }
        } catch (e) {
          // Fallback to defaults
        }

        if (response.status === 410) {
          errorHeading = 'Secret Expired';
        }

        showError(errorHeading, errorMessage);
      }
    } catch (err) {
      console.error('Error revealing secret:', err);
      showError('Connection Error', 'Failed to connect to the server. Please check your internet connection and try again.');
    }
  });

  // Handle Copy to Clipboard click
  btnCopy.addEventListener('click', async () => {
    const textToCopy = secretValue.textContent;
    
    try {
      await navigator.clipboard.writeText(textToCopy);
      
      // Update Copy button state
      const copyText = document.getElementById('copy-text');
      const copyIcon = document.getElementById('copy-icon');
      
      copyText.textContent = 'Copied!';
      copyIcon.textContent = '✓';
      btnCopy.classList.add('success');
      
      // Show Toast notification
      toast.classList.remove('hidden');
      // Force reflow to trigger animation
      void toast.offsetWidth;
      toast.classList.add('show');
      
      // Reset button and hide toast after 2.5 seconds
      setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 200);
        
        copyText.textContent = 'Copy';
        copyIcon.textContent = '📋';
        btnCopy.classList.remove('success');
      }, 2500);
      
    } catch (err) {
      console.error('Failed to copy text:', err);
      alert('Failed to copy. Please manually select and copy the text.');
    }
  });

  // Handle Dropdown toggle
  btnDownload.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = downloadDropdown.classList.toggle('open');
    btnDownload.setAttribute('aria-expanded', isOpen);
  });

  // Close dropdown when clicking outside
  document.addEventListener('click', () => {
    downloadDropdown.classList.remove('open');
    btnDownload.setAttribute('aria-expanded', 'false');
  });

  // Handle dropdown format items click
  const dropdownItems = downloadDropdown.querySelectorAll('.dropdown-item');
  dropdownItems.forEach(item => {
    item.addEventListener('click', (e) => {
      const ext = e.currentTarget.getAttribute('data-ext');
      if (decryptedPlaintext && ext) {
        downloadSecretAsFile(decryptedPlaintext, ext);
      }
      downloadDropdown.classList.remove('open');
      btnDownload.setAttribute('aria-expanded', 'false');
    });
  });

  // Client-side file generation and export
  function downloadSecretAsFile(plaintext, extension) {
    let mimeType = 'text/plain';
    let filename = `vault-secret.${extension}`;
    let finalContent = plaintext;

    switch (extension) {
      case 'env':
        filename = '.env';
        break;
      case 'md':
        mimeType = 'text/markdown';
        break;
      case 'docx':
        mimeType = 'application/msword';
        finalContent = `\uFEFF${plaintext}`; 
        break;
    }

    const blob = new Blob([finalContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function showError(title, message) {
    errorTitle.textContent = title;
    errorDesc.textContent = message;
    transitionCard(revealCard, errorCard);
  }

  function transitionCard(fromCard, toCard) {
    fromCard.classList.remove('active');
    setTimeout(() => {
      toCard.classList.add('active');
    }, 200);
  }
});
