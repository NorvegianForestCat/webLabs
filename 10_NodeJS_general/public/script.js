const API_BASE = "http://localhost:3000/api/v1/";
const fileListUl = document.getElementById("file-list-ul");
const currentPathEl = document.getElementById("currentPath");
const notificationEl = document.getElementById("notification");

let selectedItem = null;

async function refreshList() {
    try {
        const response = await fetch(API_BASE + "list");
        const data = await response.json();

        fileListUl.innerHTML = data.items;
        currentPathEl.textContent = data.currentPath;

        selectedItem = null;
    } catch (error) {
        showNotification("Failed to load list", "error");
    }
}

function showNotification(message, type) {
    notificationEl.textContent = message;
    notificationEl.className = type;
    notificationEl.style.display = "block";
    setTimeout(() => {
        notificationEl.style.display = "none";
    }, 3000);
}

function openModal(modalId) {
    document.getElementById(modalId).style.display = "block";
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = "none";
    document
        .querySelectorAll(`#${modalId} input`)
        .forEach((input) => (input.value = ""));
}

document
    .getElementById("btnCreateDir")
    .addEventListener("click", () => openModal("modalDir"));
document
    .getElementById("btnCreateFile")
    .addEventListener("click", () => openModal("modalFile"));
document
    .getElementById("btnMove")
    .addEventListener("click", () => openModal("modalMove"));

document.getElementById("btnOpen").addEventListener("click", async () => {
    if (!selectedItem) return showNotification("Select an item", "error");

    const selectedEl = document.querySelector(
        `.file-item[data-name="${selectedItem}"]`,
    );
    const type = selectedEl ? selectedEl.dataset.type : "D";

    const response = await fetch(API_BASE + "open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: selectedItem, type: type }),
    });

    const data = await response.json();

    if (response.ok) {
        await refreshList();
    } else {
        showNotification(data.message, "error");
    }
});

document.getElementById("btnDelete").addEventListener("click", async () => {
    if (!selectedItem) return showNotification("Select an item", "error");

    const response = await fetch(API_BASE + "delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: selectedItem }),
    });

    const data = await response.json();

    if (response.ok) {
        showNotification("Deleted successfully", "success");
        await refreshList();
    } else {
        showNotification(data.message, "error");
    }
});

document.getElementById("btnConfirmDir").addEventListener("click", async () => {
    const name = document.getElementById("dirName").value.trim();
    if (!name) return showNotification("Name cannot be empty", "error");

    const response = await fetch(API_BASE + "create-dir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name }),
    });

    const data = await response.json();

    if (response.ok) {
        showNotification("Directory created", "success");
        await refreshList();
    } else {
        showNotification(data.message, "error");
    }

    closeModal("modalDir");
});

document
    .getElementById("btnConfirmFile")
    .addEventListener("click", async () => {
        const fileName = document.getElementById("fileName").value.trim();
        const fileExt = document.getElementById("fileExt").value.trim();
        if (!fileName)
            return showNotification("File name cannot be empty", "error");

        const response = await fetch(API_BASE + "create-file", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fileName: fileName, fileExt: fileExt }),
        });

        const data = await response.json();

        if (response.ok) {
            showNotification("File created", "success");
            await refreshList();
        } else {
            showNotification(data.message, "error");
        }

        closeModal("modalFile");
    });

document
    .getElementById("btnConfirmMove")
    .addEventListener("click", async () => {
        const source = document.getElementById("moveFrom").value.trim();
        const target = document.getElementById("moveTo").value.trim();
        if (!source || !target)
            return showNotification("Source and target must to be", "error");

        const response = await fetch(API_BASE + "move", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ from: source, to: target }),
        });

        const data = await response.json();

        if (response.ok) {
            showNotification("Moved successfull", "success");
            await refreshList();
        } else {
            showNotification(data.message, "error");
        }

        closeModal("modalMove");
    });

document.querySelectorAll(".modal .close").forEach((btn) => {
    console.log(btn.dataset.modal);
    btn.addEventListener("click", () => closeModal(btn.dataset.modal));
});

window.addEventListener("click", (e) => {
    if (e.target.classList.contains("modal")) {
        closeModal(e.target.id);
    }
});

fileListUl.addEventListener("click", (e) => {
    const item = e.target.closest(".file-item");
    if (!item) return;

    document
        .querySelectorAll(".file-item")
        .forEach((el) => el.classList.remove("selected"));

    item.classList.add("selected");
    selectedItem = item.dataset.name;
});

document.addEventListener("DOMContentLoaded", () => {
    refreshList();
});
