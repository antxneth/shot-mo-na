// ----- CAMERA SET UP ----- //
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const context = canvas.getContext('2d');
// ----- INTRO ----- //
const intro = document.getElementById('intro');
const startButton = document.getElementById('start-button');
// ----- BOOTH PAGE ----- //
const photobooth = document.getElementById('photobooth');
const captureButton = document.getElementById('capture-button');
const stopButton = document.getElementById('stop-button');
const timerSelect = document.getElementById('timer');
const photoCountSelect = document.getElementById('photo-count');
const shutterSound = document.getElementById('shutter-sound');
const filterSelect = document.getElementById('filter');
const flash = document.getElementById('flash');
const flipButton = document.getElementById('flip-button');
// ----- HELP MODAL ----- //
const helpButton = document.getElementById('help-button');
const helpModal = document.getElementById('helpModal');
const closeModal = document.querySelector('.close');
// ----- RETAKE OR PROCEED BUTTON ----- //
const retakeAllButton = document.getElementById('retake-all-button');
const proceedButton = document.getElementById('proceed-button');

// ----- EDIT PAGE ----- //
const stripPreview = document.getElementById('strip-preview');
const filterEditor = document.getElementById('filter-editor');
const rotateButton = document.getElementById('rotate-button');
const backgroundPicker = document.getElementById('background-picker');
const cropButton = document.getElementById('crop-button');
const layoutDropdown = document.getElementById('layout-dropdown');

const downloadButton = document.getElementById('download-button');
const printButton = document.getElementById('print-button');
const shareButton = document.getElementById('share-button');

// ----- CAPTURE PAGE ----- //
let currentStream;
let countdownInterval; 
let usingFrontCamera = true;
let isCapturing = false;
let cancelRequested = false;
let capturedImages = [];

// ----- EDIT PAGE -----//
let currentRotation = 0;
let currentFilter = '';
let currentCrop = false;


// === FLIP HINT ===
window.addEventListener('load', () => {
  const hasSeenHint = localStorage.getItem('seenFlipHint');
  const flipHint = document.getElementById('flip-hint');

  if (!hasSeenHint) {
    flipHint.style.display = 'block';
    localStorage.setItem('seenFlipHint', 'true');
  }
});

// === CAMERA PERMISSION ===
async function startCamera(front = true) {
  if (currentStream) {
    currentStream.getTracks().forEach(track => track.stop());
  }

  try {
    const constraints = {
      video: {
        facingMode: front ? "user" : "environment"
      },
      audio: false
    };

    currentStream = await navigator.mediaDevices.getUserMedia(constraints);
    video.srcObject = currentStream;
  } catch (err) {
    alert("Camera access denied or not available.");
    console.error(err);
  }
}

// === HIDE INTRO, OPEN BOOTH PAGE ===
startButton.addEventListener('click', () => {
  intro.style.display = 'none';
  photobooth.style.display = 'block';

  // === HELP MODAL LOGIC ===
  helpButton.addEventListener('click', () => {
    helpModal.classList.remove('hidden');
  });
  closeModal.addEventListener('click', () => {
    helpModal.classList.add('hidden');
  });
  helpModal.addEventListener('click', (e) => {
    if (e.target === helpModal) {
      helpModal.classList.add('hidden');
    }
  });

  startCamera();
});

// === FLIP CAMERA LOGIC ===
flipButton.addEventListener('click', () => {
  usingFrontCamera = !usingFrontCamera;
  startCamera(usingFrontCamera);
});

// === COUNTDOWN LOGIC ===
function startCountdown(seconds, callback) {
  const countdownOverlay = document.createElement('div');
  countdownOverlay.className = 'countdown-overlay';
  document.body.appendChild(countdownOverlay);

  let current = seconds;
  countdownOverlay.textContent = current;

  countdownInterval = setInterval(() => {
    current--;
    if (current > 0) {
      countdownOverlay.textContent = current;
    } else {
      clearInterval(countdownInterval);
      document.body.removeChild(countdownOverlay);
      callback();
    }
  }, 1000);
}

// === ADD THUMBNAIL FUNCTION ===
function addThumbnail(imageDataUrl, index) {
  const filmstrip = document.getElementById('filmstrip');

  const thumbnailWrapper = document.createElement('div');
  thumbnailWrapper.classList.add('thumbnail-wrapper');
  thumbnailWrapper.dataset.index = index;

  const thumbnail = document.createElement('img');
  thumbnail.src = imageDataUrl;
  thumbnail.classList.add('thumbnail');
  thumbnailWrapper.appendChild(thumbnail);

  const retakeIcon = document.createElement('img');
  retakeIcon.src = 'assets/retake-icon.svg';
  retakeIcon.alt = 'Retake';
  retakeIcon.classList.add('retake-icon');
  thumbnailWrapper.appendChild(retakeIcon);

  filmstrip.appendChild(thumbnailWrapper);
  // === RETAKE BUTTON CLICK ===
  retakeIcon.addEventListener('click', (e) => {
    e.stopPropagation();

    const overlay = document.createElement('div');
    overlay.classList.add('confirmation-overlay');

    const confirmationBox = document.createElement('div');
    confirmationBox.classList.add('confirmation-box');

    const confirmationMessage = document.createElement('p');
    confirmationMessage.textContent = "Are you sure you want to retake this photo?";
    confirmationBox.appendChild(confirmationMessage);

    const confirmButton = document.createElement('button');
    confirmButton.textContent = "Yes, Retake";
    confirmButton.classList.add('confirm-button');
    confirmationBox.appendChild(confirmButton);

    const cancelButton = document.createElement('button');
    cancelButton.textContent = "Cancel";
    cancelButton.classList.add('cancel-button');
    confirmationBox.appendChild(cancelButton);

    overlay.appendChild(confirmationBox);
    document.body.appendChild(overlay);
    // === CONFIRM RETAKE ===
    confirmButton.addEventListener('click', () => {
      thumbnailWrapper.classList.add('selected');
      startCountdown(3, () => {
        flash.classList.add('active');
        setTimeout(() => flash.classList.remove('active'), 200);
        shutterSound.currentTime = 0;
        shutterSound.play();

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.save();
        context.translate(canvas.width, 0);
        context.scale(-1, 1);
        context.filter = filterSelect.value;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        context.restore();

        const newImageData = canvas.toDataURL('image/jpeg');
        capturedImages[index] = newImageData;

        thumbnail.src = newImageData;
        thumbnailWrapper.classList.remove('selected');
      });
      document.body.removeChild(overlay);
    });
    // === CANCEL RETAKE ===
    cancelButton.addEventListener('click', () => {
      document.body.removeChild(overlay);
    });
  });
}

//==== CAPTURE BUTTON LOGIC ===//
captureButton.addEventListener('click', async () => {
  if (isCapturing) return;
  isCapturing = true;
  cancelRequested = false;

  // --- UI SETUP --- //
  captureButton.style.display = 'none';
  stopButton.style.display = 'block';
  document.querySelector('.controls').style.display = 'none';
  document.getElementById('filmstrip').style.display = 'flex';
  document.getElementById('filmstrip').innerHTML = '';
  capturedImages = [];

  const count = parseInt(photoCountSelect.value);
  const timer = parseInt(timerSelect.value);

  for (let i = 0; i < count; i++) {
    if (cancelRequested) break;

    // --- COUNTDOWN PHASE --- //
    if (timer > 0) {
      await new Promise((resolve) => {
        let secondsLeft = timer;
        const countdownOverlay = document.createElement('div');
        countdownOverlay.className = 'countdown-overlay';
        countdownOverlay.textContent = secondsLeft;
        document.body.appendChild(countdownOverlay);

        countdownInterval = setInterval(() => {
          if (cancelRequested) {
            clearInterval(countdownInterval);
            countdownOverlay.remove();
            resolve();
            return;
          }

          secondsLeft--;
          if (secondsLeft > 0) {
            countdownOverlay.textContent = secondsLeft;
          } else {
            clearInterval(countdownInterval);
            countdownOverlay.remove();
            resolve();
          }
        }, 1000);
      });

      if (cancelRequested) break;
    }

    // --- CAPTURE PHOTO --- //
    flash.classList.add('active');
    setTimeout(() => flash.classList.remove('active'), 200);

    shutterSound.currentTime = 0;
    shutterSound.play();

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    context.save();
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.filter = filterSelect.value;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    context.restore();

    const imageData = canvas.toDataURL('image/jpeg');
    capturedImages.push(imageData);
    addThumbnail(imageData, capturedImages.length - 1);

    if (i < count - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  // --- FINAL UI STATE --- //
  isCapturing = false;
  stopButton.style.display = 'none';

  if (!cancelRequested && capturedImages.length > 0) {
    const postCaptureButtons = document.getElementById('post-capture-buttons');
    postCaptureButtons.style.display = 'flex';
    requestAnimationFrame(() => postCaptureButtons.classList.add('show'));

    // Show filmstrip hints
    document.getElementById('retake-hint').style.display = 'block';
    document.getElementById('post-capture-hint').style.display = 'block';
  } else {
    // Reset UI if cancelled before completing
    document.querySelector('.controls').style.display = 'flex';
    captureButton.style.display = 'block';
    document.getElementById('filmstrip').style.display = 'none';
    document.getElementById('filmstrip').innerHTML = '';
  }
});


//==== CANCEL BUTTON LOGIC ===//
stopButton.addEventListener('click', () => {
  cancelRequested = true;

  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
    const overlay = document.querySelector('.countdown-overlay');
    if (overlay) overlay.remove();
  }

  // --- RESET UI --- //
  stopButton.style.display = 'none';
  captureButton.style.display = 'block';
  document.querySelector('.controls').style.display = 'flex';
  document.getElementById('filmstrip').style.display = 'none';
  document.getElementById('filmstrip').innerHTML = '';

  isCapturing = false;
});


//==== FILTER SELECT LOGIC ===//
filterSelect.addEventListener('change', () => {
  video.style.filter = filterSelect.value;
});

//==== RETAKE ALL BUTTON LOGIC ===//
retakeAllButton.addEventListener('click', () => {
  capturedImages = [];
  document.getElementById('filmstrip').innerHTML = '';
  document.querySelector('.controls').style.display = 'flex';
  document.getElementById('post-capture-buttons').style.display = 'none';
  document.getElementById('retake-hint').style.display = 'none';
    document.getElementById('filmstrip').style.display = 'none';
  captureButton.style.display = 'block';
  stopButton.style.display = 'none';
});

// === GO TO EDIT PAGE === //
proceedButton.addEventListener('click', () => {
  document.getElementById('photobooth').style.display = 'none';
  document.getElementById('editing-page').style.display = 'block';
  updateEditingStrip();
});

document.getElementById('back-to-booth').addEventListener('click', () => {
  document.getElementById('editing-page').style.display = 'none';
  document.getElementById('photobooth').style.display = 'block';
});

// === UPDATE EDITING STRIP === //
function updateEditingStrip() {
  stripPreview.innerHTML = '';

    stripPreview.style.flexDirection = layoutDropdown.value === 'horizontal' ? 'row' : 'column';
    stripPreview.style.display = 'flex';

  capturedImages.forEach((img, i) => {
    const wrapper = document.createElement('div');
    wrapper.classList.add('edit-photo-wrapper');

    const image = document.createElement('img');
    image.src = img;
    image.classList.add('edit-photo');
    image.dataset.index = i;

    // --- APPLY EDITS --- //
    image.style.transform = `rotate(${currentRotation}deg)`;
    image.style.filter = currentFilter;
    if (currentCrop) image.classList.add('cropped');
    else image.classList.remove('cropped');

    wrapper.appendChild(image);
    stripPreview.appendChild(wrapper);
  });
  stripPreview.style.background = backgroundPicker.value;
}

// === ROTATE === //
rotateButton.addEventListener('click', () => {
  currentRotation = (currentRotation + 90) % 360;
  updateEditingStrip();
});

// === FILTER === //
filterEditor.addEventListener('change', () => {
  currentFilter = filterEditor.value;
  updateEditingStrip();
});

// === CROP === //
cropButton.addEventListener('click', () => {
  currentCrop = !currentCrop;
  updateEditingStrip();
});

// === BG === //
backgroundPicker.addEventListener('input', () => {
  updateEditingStrip();
});

// === Layout === //
layoutDropdown.addEventListener('change', () => {
  updateEditingStrip();
});

downloadButton.addEventListener('click', () => {
  html2canvas(document.getElementById('strip-export-wrapper')).then(canvas => {
    const link = document.createElement('a');
    link.download = 'photo-strip.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  });
});

printButton.addEventListener('click', () => {
  html2canvas(document.getElementById('strip-export-wrapper')).then(canvas => {
    const win = window.open('', '_blank');
    win.document.write(`<img src="${canvas.toDataURL('image/png')}" onload="window.print(); window.close();" />`);
  });
});

shareButton.addEventListener('click', async () => {
  const canvas = await html2canvas(document.getElementById('strip-export-wrapper'));
  canvas.toBlob(async blob => {
    const file = new File([blob], 'photo-strip.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: 'My Photo Strip',
        text: 'Check this out!',
      });
    } else {
      alert('Sharing not supported on this device.');
    }
  });
});