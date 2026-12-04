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
    /** Load an image from a URL and return its object URL.
     *  @param {string} url - The URL of the image to load
     *  @returns {Promise<string>} A promise resolving to the object URL of the loaded image
     *  @throws {Error} If the image fails to load, an error is thrown
     */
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
    /** Display the current image in the image container.
     *  @returns {Promise<void>} A promise resolving when the image is displayed
     *  @throws {Error} If there are no images to display, an error is logged
     */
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
