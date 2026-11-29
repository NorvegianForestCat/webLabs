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
    logger.error({ object: object, action: action }, message || "");
    return res.status(status_code).json({ message });
}

function checkPath(targetPath, obj, action, res) {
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
    if (!value || typeof value !== "string" || value.trim() === "") {
        throw new Error(`${fieldName} is invalid or empty`);
    }
    return value.trim();
}

function handleRoute(action, handler) {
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
    logger.info({ object: obj, action: action }, message);
    res.json({
        status: 200,
        message: message,
    });
}

function getPath(item, itemName, action, res) {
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

app.get(
    "/",
    handleRoute("load_page", async (_, res) => {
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

app.listen(PORT, HOSTNAME, () => {
    logger.info("SERVER STARTED");
});
