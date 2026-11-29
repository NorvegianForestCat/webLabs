const imageContainer = document.getElementById("image");
const prevButton = document.getElementById("prev");
const nextButton = document.getElementById("next");
const loader = document.getElementById("loader");

const imageCount = 50;
const images = Array.from({ length: imageCount }, (_, i) => {
    const randomId = Math.floor(Math.random() * 1085);
    return `https://picsum.photos/id/${randomId}/4000/3000`;
});

let currentIndex = 0;

async function loadImage(url) {
    try {
        const response = await fetch(url);

        const blob = await response.blob();
        const imageUrl = URL.createObjectURL(blob);

        return imageUrl;
    } catch (error) {
        console.error("Error loading image:", error);
        throw error;
    } finally {
    }
}

async function displayImage() {
    if (images.length === 0) {
        console.error("No images to display.");
        return;
    }

    try {
        imageContainer.classList.remove("loaded");

        const imageUrl = await loadImage(images[currentIndex]);
        imageContainer.src = imageUrl;

        imageContainer.classList.add("loaded");
    } catch (error) {
        console.error("Error displaying image:", error);
    }
}

nextButton.addEventListener("click", () => {
    currentIndex = (currentIndex + 1) % images.length;
    displayImage();
});

prevButton.addEventListener("click", () => {
    currentIndex = (currentIndex - 1 + images.length) % images.length;
    displayImage();
});

displayImage();
