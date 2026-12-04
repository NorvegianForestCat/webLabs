const input = document.getElementById("htmlInput");
const button = document.getElementById("showButton");
const tree = document.getElementById("tree");

function escapeHTML(text) {
    /** Escape HTML special characters in a string to prevent DOM injection.
     *  Converts &, <, >, " and ' to their corresponding HTML entities.
     *  This is safe for displaying raw text content in the DOM, not for inserting as HTML.
     *  @param {string} text - The text content to escape
     *  @returns {string} The text with HTML special characters replaced by entities
     */
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function renderNode(node) {
    /** Render a single DOM node as HTML for the tree display.
     *  Converts a DOM node to a tree-friendly HTML representation with proper
     *  styling classes for different node types (elements, text, comments, doctype, fragments).
     *  Handles whitespace-only text nodes by returning empty string.
     *  @param {Node} node - The DOM node to render
     *  @returns {string} HTML string representing the node, or empty string if nodeType is 9 (Document)
     */
    if (node.nodeType === 3 && /^\s*$/.test(node.nodeValue)) {
        return "";
    }

    let label = "";

    switch (node.nodeType) {
        case 1:
            label = `<span class="node-element">&lt;${node.nodeName.toLowerCase()}&gt;</span>`;
            break;
        case 3:
            label = `<span class="node-text">#text /${escapeHTML(node.nodeValue)}/</span>`;
            break;
        case 8:
            label = `<span class="node-comment">#comment /${escapeHTML(node.nodeValue)}/</span>`;
            break;
        case 9:
            return "";
        case 10:
            label = `<span class="node-doctype">#doctype</span>`;
            break;
        case 11:
            label = `<span class="node-fragment">#fragment</span>`;
            break;
        default:
            return "";
    }

    if (!node.hasChildNodes()) {
        return `<div class="tree-node">${label}</div>`;
    }

    const childrenHTML = Array.from(node.childNodes)
        .map((child) => renderNode(child))
        .filter(Boolean)
        .join("");

    if (!childrenHTML) {
        return `<div class="tree-node">${label}</div>`;
    }

    return `<details open><summary>${label}</summary>${childrenHTML}</details>`;
}

button.addEventListener("click", () => {
    /** Handle the button click event to build and display the DOM tree.
     *  Gets the HTML from the input field, validates it's not empty,
     *  creates a temporary iframe to parse the HTML, and renders the DOM tree
     *  into the tree container with success/error messages.
     *  @param {MouseEvent} event - The click event (implicit, not used directly)
     *  @returns {void} Updates the tree innerHTML and visibility class
     */
    const html = input.value;

    tree.innerHTML = "";
    tree.classList.remove("visible");

    if (!html.trim()) {
        tree.innerHTML =
            '<div class="error-message">Error: empty input field.</div>';
        tree.classList.add("visible");
        return;
    }

    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    document.body.append(iframe);

    const doc = iframe.contentDocument;

    doc.open();
    doc.write(html);
    doc.close();

    const rootNodes = Array.from(doc.childNodes);

    iframe.remove();

    const treeHTML = rootNodes
        .map((node) => renderNode(node))
        .filter(Boolean)
        .join("");

    tree.innerHTML = `<div class="success-message">DOM tree was successfully built.</div>${treeHTML}`;
    tree.classList.add("visible");
});
