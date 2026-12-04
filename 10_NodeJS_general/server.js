const express = require("express");
const logger = require("./logger");
const path = require("path");
const fs = require("fs/promises");
const ejs = require("ejs");

process.loadEnvFile(".env");
const env = process.env;

const app = express();
const PORT = env.PORT || 3000;
const HOSTNAME = env.HOSTNAME || "localhost";
const SERVICE_DIR = path.join(__dirname, env.SERVICE_DIR || ".service_data");

let dirPointer = SERVICE_DIR;

app.set("view engine", "ejs");
app.set("views", `${__dirname}/views`);

app.use(express.static(`${__dirname}/public`));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

function returnError(object, action, message, status_code, res) {
    /** Log an error and send a JSON error response.
     *  @param {string} object - The object/context where the error occurred
     *  @param {string} action - The action that triggered the error
     *  @param {string} [message] - Optional error message
     *  @param {number} status_code - HTTP status code to return
     *  @param {object} res - Express response object
     *  @returns {object} JSON response with error message and status
     */
    logger.error({ object: object, action: action }, message || "");
    return res.status(status_code).json({ message });
}

function checkPath(targetPath, obj, action, res) {
    /** Validate that a target path is inside the allowed service directory.
     *  Prevents path traversal attacks by resolving and comparing paths.
     *  @param {string} targetPath - The path to validate
     *  @param {string} obj - The object/context making the request (for error reporting)
     *  @param {string} action - The action being performed (for error reporting)
     *  @param {object} res - Express response object to send error if validation fails
     *  @returns {boolean} true if path is valid (inside service dir), false otherwise
     */
    const resolvedBase = path.resolve(SERVICE_DIR);
    const resolvedTarget = path.resolve(targetPath);

    const isInside =
        resolvedTarget === resolvedBase ||
        resolvedTarget.startsWith(resolvedBase + path.sep);

    if (isInside) {
        return true;
    }

    returnError(obj, action, "Path traversal error", 400, res);
    return false;
}

function validateRequest(value, fieldName) {
    /** Validate that a request value is a non-empty string.
     *  Ensures the value exists, is a string type, and is not just whitespace.
     *  @param {any} value - The value to validate
     *  @param {string} fieldName - The name of the field being validated (for error messages)
     *  @returns {string} The trimmed value if valid
     *  @throws {Error} If value is invalid or empty
     */
    if (!value || typeof value !== "string" || value.trim() === "") {
        throw new Error(`${fieldName} is invalid or empty`);
    }
    return value.trim();
}

function handleRoute(action, handler) {
    /** Wrap an async route handler to catch errors and send proper error responses.
     *  Provides consistent error handling across all routes by catching async errors
     *  and delegating to the returnError function.
     *  @param {string} action - The action name for error logging context
     *  @param {function} handler - The async route handler function (req, res) => Promise<void>
     *  @returns {function} Express middleware function (req, res) => Promise<void>
     */
    return async (req, res) => {
        try {
            await handler(req, res);
        } catch (error) {
            returnError(
                error.name,
                action,
                `${error.message}` || "Unexpected error",
                500,
                res,
            );
        }
    };
}

function sendSuccess(obj, action, message, res) {
    /** Log a success message and send a JSON success response.
     *  @param {string|object} obj - The object/context that triggered the success
     *  @param {string} action - The action that succeeded
     *  @param {string} message - The success message to log and return
     *  @param {object} res - Express response object
     *  @returns {object} JSON response with status 200 and message
     */
    logger.info({ object: obj, action: action }, message);
    res.json({
        status: 200,
        message: message,
    });
}

function getPath(item, itemName, action, res) {
    /** Resolve and validate a file/directory path for operations.
     *  Special handling: prevents creating files with system-reserved names (e.g., "..").
     *  Validates the request value and resolves the target path within the service directory.
     *  @param {string} item - The filename or directory name to process
     *  @param {string} itemName - The name label for error messages
     *  @param {string} action - The operation being performed (create_file, delete, move, etc.)
     *  @param {object} res - Express response object for error responses
     *  @returns {string|null} The resolved target path, or null if validation failed
     *  @throws {ReferenceError} If item is ".." and action is "create_file"
     */
    if (item === ".." && action == "create_file")
        throw new ReferenceError(
            "It is not possible to create a file with a name that matches a system name");

    try {
        validateRequest(item, itemName);
    } catch (error) {
        returnError(item, action, `${error.message}\n${error.stack}`, 400, res);
        return null;
    }

    const cleanName = item.trim();
    const targetPath = path.resolve(dirPointer, cleanName);

    if (!checkPath(targetPath, cleanName, action, res)) {
        return null;
    }

    return targetPath;
}

function shutdownServer(signal, server, code) {
    /** Gracefully shut down the HTTP server.
     *  Logs the signal received, closes the server, and exits the process with the given code.
     *  @param {string} signal - The signal that triggered the shutdown (e.g., "SIGINT", "SIGTERM")
     *  @param {object} server - The HTTP server instance to close
     *  @param {number} code - The exit code to use when process exits
     */
    logger.info("Shutting down server with signal:", signal);
    server.close(() => {
        logger.info("Server closed with code:", code);
        process.exit(code);
    });
}

app.get(
    "/",
    handleRoute("load_page", async (_, res) => {
        /** Serve the main page for the file service.
         *  Renders the index EJS template with the current path and empty item list.
         *  @param {object} _ - The request object (not used in this handler)
         *  @param {object} res - Express response object for rendering the template
         *  @returns {void} Renders "index" view with currentPath and items locals
         */
        logger.info({ object: "", action: "load_page" }, "Page loaded");

        res.render("index", {
            currentPath: path.relative(__dirname, dirPointer) || SERVICE_DIR,
            items: [],
        });
    }),
);

app.get(
    "/api/v1/list",
    handleRoute("list", async (_, res) => {
        /** API endpoint to list files and directories in the current service path.
         *  Reads the directory, formats items with type (D for directory, F for file),
         *  and renders the file-list EJS partial. Includes ".." if not at the service root.
         *  @param {object} _ - The request object (not used in this handler)
         *  @param {object} res - Express response object for JSON response
         *  @returns {void} Sends JSON with items array and currentPath
         */
        let fileList, currentPath;

        let files = await fs.readdir(dirPointer, { withFileTypes: true });
        files = files.map((item) => ({
            name: item.name,
            type: item.isDirectory() ? "D" : "F",
        }));

        currentPath = path.relative(__dirname, dirPointer);
        if (dirPointer != SERVICE_DIR) files.unshift({ name: "..", type: "D" });

        fileList = await ejs.renderFile("views/partials/file-list.ejs", {
            items: files,
        });

        logger.info(
            { object: currentPath, action: "list" },
            "File list returned",
        );
        res.json({ items: fileList, currentPath: currentPath || "" });
    }),
);

app.post(
    "/api/v1/create-dir",
    handleRoute("create_dir", async (req, res) => {
        /** Create a new directory inside the service directory.
         *  Validates the directory name (rejects ".."), creates the directory recursively,
         *  and sends a success response.
         *  @param {object} req - The request object containing the directory name in req.body.name
         *  @param {object} res - Express response object
         *  @param {string} req.body.name - The name of the directory to create
         *  @returns {void} Sends success or error response via handleRoute
         */
        const dirName = req.body?.name;
        if(dirName === "..") return;
        const dirPath = getPath(dirName, "Directory name", "create_dir", res);
        if (!dirPath) return;

        await fs.mkdir(dirPath, { recursive: true });
        sendSuccess(dirName, "create_dir", "Directory created", res);
    }),
);

app.post(
    "/api/v1/create-file",
    handleRoute("create_file", async (req, res) => {
        /** Create a new file inside the service directory.
         *  Extracts fileName and optional fileExt from the request body,
         *  validates the file name, creates parent directories recursively,
         *  creates an empty file, and sends a success response.
         *  @param {object} req - The request object containing fileName and fileExt
         *  @param {string} req.body.fileName - The base name of the file to create
         *  @param {string} [req.body.fileExt=""] - Optional file extension (without the dot)
         *  @param {object} res - Express response object
         *  @returns {void} Sends success or error response via handleRoute
         */
        const { fileName, fileExt = "" } = req.body;

        const objPath = getPath(fileName, "File name", "create_file", res);
        if (!objPath) return;

        const obj = fileExt ? `${objPath}.${fileExt}` : objPath;

        await fs.mkdir(path.dirname(obj), { recursive: true });
        await fs.writeFile(obj, "");
        sendSuccess(obj, "create_file", "File created", res);
    }),
);

app.post(
    "/api/v1/delete",
    handleRoute("delete", async (req, res) => {
        /** Delete a file or directory from the service directory.
         *  Validates the item name, checks that the root service directory cannot be deleted,
         *  removes the item recursively (including nested content), and sends a success response.
         *  @param {object} req - The request object containing the item name in req.body.name
         *  @param {string} req.body.name - The name of the item to delete
         *  @param {object} res - Express response object
         *  @returns {void} Sends success or error response via handleRoute
         */
        const itemName = req.body.name;

        const itemPath = getPath(itemName, "Item name", "delete", res);
        if (!itemPath) return;

        if (path.resolve(itemPath) === path.resolve(SERVICE_DIR)) {
            returnError(
                itemName,
                "delete",
                "Cannot delete root service directory",
                403,
                res,
            );
            return;
        }

        await fs.rm(itemPath, { recursive: true });
        sendSuccess(itemName, "delete", "Item deleted", res);
    }),
);

app.post(
    "/api/v1/move",
    handleRoute("move", async (req, res) => {
        /** Move (rename) a file or directory from one path to another within the service directory.
         *  Validates source and target paths for security, creates target parent directories if needed,
         *  performs the rename operation, and sends a success response with the operation details.
         *  @param {object} req - The request object containing source ("from") and target ("to") paths
         *  @param {string} req.body.from - The source file/directory name
         *  @param {string} req.body.to - The target file/directory name
         *  @param {object} res - Express response object
         *  @returns {void} Sends success or error response via handleRoute
         */
        const { from, to } = req.body;
        const obj = `${from}>${to}`;

        const fromPath = getPath(from, "Source name", "move", res);
        if (!fromPath) return;
        const toPath = getPath(to, "Target name", "move", res);
        if (!toPath) return;

        await fs.mkdir(path.dirname(toPath), { recursive: true });
        await fs.rename(fromPath, toPath);
        sendSuccess(obj, "move", "Item moved", res);
    }),
);

app.post(
    "/api/v1/open",
    handleRoute("open", async (req, res) => {
        /** Open (switch to) a directory or attempt to read a file.
         *  For directories: updates the global dirPointer to the selected directory.
         *  For files: returns an error indicating file opening is not yet implemented (WIP).
         *  Validates the item name, checks the item type (directory or file), and handles accordingly.
         *  @param {object} req - The request object containing the item name in req.body.name
         *  @param {string} req.body.name - The name of the item to open
         *  @param {object} res - Express response object
         *  @returns {void} Sends JSON response with dirPointer change or error message
         */
        const itemName = req.body.name;

        const itemPath = getPath(itemName, "Item name", "open", res);
        if (!itemPath) return;
        const itemStats = await fs.stat(itemPath);

        const itemType = itemStats.isDirectory() ? "D" : "F";

        switch (itemType) {
            case "D":
                dirPointer = itemPath;
                sendSuccess(itemName, "open", "dirPointer changed", res);
                break;
            case "F":
                returnError(
                    itemName,
                    "open",
                    "Unable to open file (WIP)",
                    400,
                    res,
                );
                break;
            default:
                returnError(itemName, "open", "Unexpected file type", 400, res);
                break;
        }
    }),
);

const server = app.listen(PORT, HOSTNAME, () => {
    logger.info("SERVER STARTED");
});

process.on("SIGINT", () => shutdownServer("SIGINT", server, 0));
process.on("SIGTERM", () => shutdownServer("SIGTERM", server, 0));

process.on("uncaughtException", (err) => {
    logger.error("Uncaught Exception:", err);
    shutdownServer("uncaughtException", server, 1);
});

process.on("unhandledRejection", (reason, promise) => {
    logger.error("Unhandled Rejection at:", promise, "reason:", reason);
    shutdownServer("unhandledRejection", server, 1);
});
