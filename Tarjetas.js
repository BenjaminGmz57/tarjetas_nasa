const APOD_ARCHIVE_URL = "https://science.nasa.gov/wp-json/wp/v2/apod-basic";
const EARLIEST_APOD_DATE = "1995-06-16";

const form = document.querySelector("#card-form");
const nameInput = document.querySelector("#recipient-name");
const relationshipSelect = document.querySelector("#relationship");
const celebrationSelect = document.querySelector("#celebration");
const dedicationInput = document.querySelector("#dedication");
const daySelect = document.querySelector("#date-day");
const monthSelect = document.querySelector("#date-month");
const yearSelect = document.querySelector("#date-year");
const imageFormat = document.querySelector("#image-format");
const downloadButton = document.querySelector("#download-button");
const cardImage = document.querySelector("#card-image");
const placeholder = document.querySelector("#card-image-placeholder");
const cardRecipient = document.querySelector("#card-recipient");
const cardHeading = document.querySelector("#card-heading");
const cardDedication = document.querySelector("#card-dedication");
const imageCaption = document.querySelector("#image-caption");
const cardDate = document.querySelector("#card-date");
const imageCredit = document.querySelector("#image-credit");
const apiStatus = document.querySelector("#api-status");
const howItWorksButton = document.querySelector("#how-it-works-button");
const helpDialog = document.querySelector("#how-it-works-dialog");
const closeDialogButton = document.querySelector("#close-dialog-button");

let currentApod = null;
let requestController = null;

const now = new Date();
const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
].join("-");

for (let year = now.getFullYear(); year >= 1995; year -= 1) {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = String(year);
    yearSelect.append(option);
}

for (let day = 1; day <= 31; day += 1) {
    const option = document.createElement("option");
    option.value = String(day).padStart(2, "0");
    option.textContent = String(day);
    daySelect.append(option);
}

const [todayYear, todayMonth, todayDay] = today.split("-");
daySelect.value = todayDay;
monthSelect.value = todayMonth;
yearSelect.value = todayYear;

function formatDate(dateString) {
    if (!dateString) return "";
    return new Intl.DateTimeFormat("es", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC"
    }).format(new Date(`${dateString}T00:00:00Z`));
}

function plainText(markup) {
    if (!markup) return "";
    const parsedMarkup = new DOMParser().parseFromString(markup, "text/html");
    return parsedMarkup.body.textContent.replace(/\s+/g, " ").trim();
}

function updateCardText() {
    const name = nameInput.value.trim();
    const relationship = relationshipSelect.value;
    const celebration = celebrationSelect.value;
    const dedication = dedicationInput.value.trim();

    const titles = {
        cumpleaños: "Feliz cumpleaños",
        aniversario: "Feliz aniversario",
        graduación: "Felicidades por tu graduación",
        "día especial": "Feliz día especial",
        agradecimiento: "Con mucho cariño",
        logro: "Felicidades por tu logro"
    };

    cardRecipient.textContent = name
        ? `Para ${name} · ${relationship}`
        : `Para alguien especial · ${relationship}`;
    const title = titles[celebration] || "Un día para celebrar";
    cardHeading.textContent = `¡${title}${name ? `, ${name}` : ""}!`;
    cardDedication.textContent = dedication || "Un pedacito de cielo para celebrar contigo.";
}

function setStatus(message, state = "") {
    apiStatus.textContent = message;
    apiStatus.dataset.state = state;
}

function getSelectedDate() {
    const { value: day } = daySelect;
    const { value: month } = monthSelect;
    const { value: year } = yearSelect;
    if (!day || !month || !year) return { date: "", error: "" };

    const date = `${year}-${month}-${day}`;
    const parsedDate = new Date(`${date}T00:00:00Z`);
    if (
        parsedDate.getUTCFullYear() !== Number(year)
        || parsedDate.getUTCMonth() + 1 !== Number(month)
        || parsedDate.getUTCDate() !== Number(day)
    ) {
        return { date: "", error: "Esa fecha no existe. Revisa el día y el mes." };
    }
    if (date > today) {
        return { date: "", error: "Elige una fecha que no sea posterior a hoy." };
    }
    return { date, error: "" };
}

function clearApod() {
    currentApod = null;
    cardImage.hidden = true;
    cardImage.removeAttribute("src");
    placeholder.hidden = false;
    imageCaption.textContent = "";
    imageCredit.textContent = "";
    cardDate.textContent = "";
    downloadButton.disabled = true;
}

function updateApodForSelectedDate() {
    const selection = getSelectedDate();
    if (selection.error) {
        loadApod("");
        setStatus(selection.error, "error");
        return;
    }
    if (!selection.date) {
        loadApod("");
        setStatus("Completa el día, mes y año para buscar la imagen.");
        return;
    }
    loadApod(selection.date);
}

async function fetchArchivePage(pageNumber, signal) {
    const url = new URL(APOD_ARCHIVE_URL);
    url.searchParams.set("page", String(pageNumber));
    const response = await fetch(url, { signal });
    const responseBody = await response.text();
    let items;

    try {
        items = JSON.parse(responseBody);
    } catch {
        if (!response.ok) {
            throw new Error(`El archivo de NASA respondió con el error HTTP ${response.status}.`);
        }
        throw new Error("NASA devolvió una respuesta que no se pudo leer.");
    }

    if (!response.ok) {
        const reason = items.message || items.error?.message || `Error HTTP ${response.status}`;
        throw new Error(reason);
    }
    if (!Array.isArray(items)) {
        throw new Error("El archivo de NASA devolvió un formato de datos inesperado.");
    }

    const totalPages = Number(response.headers.get("X-WP-TotalPages"));
    if (!Number.isInteger(totalPages) || totalPages < 1) {
        throw new Error("NASA no informó cuántas páginas tiene el archivo APOD.");
    }

    return { items, totalPages };
}

async function findApodByDate(date, signal) {
    const firstPage = await fetchArchivePage(1, signal);
    const newestAvailableDate = firstPage.items[0]?.date;
    if (!newestAvailableDate || firstPage.items.length === 0) {
        throw new Error("La primera página del archivo APOD está vacía.");
    }

    const daysBack = Math.max(0, Math.floor(
        (Date.parse(`${newestAvailableDate}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`))
        / 86400000
    ));
    const pageSize = firstPage.items.length;
    let pageNumber = Math.min(
        firstPage.totalPages,
        Math.floor(daysBack / pageSize) + 1
    );

    for (let attempt = 0; attempt < 8; attempt += 1) {
        const page = pageNumber === 1
            ? firstPage
            : await fetchArchivePage(pageNumber, signal);
        if (signal.aborted) return null;

        const apod = page.items.find((item) => item.date === date);
        if (apod) return apod;

        const newestDate = page.items[0]?.date;
        const oldestDate = page.items[page.items.length - 1]?.date;
        if (!newestDate || !oldestDate) {
            throw new Error(`La página ${pageNumber} del archivo de NASA está vacía.`);
        }

        if (date > newestDate) {
            pageNumber -= 1;
        } else if (date < oldestDate) {
            pageNumber += 1;
        } else {
            return null;
        }

        if (pageNumber < 1 || pageNumber > firstPage.totalPages) return null;
    }

    throw new Error("No se pudo ubicar esa fecha dentro del archivo APOD. Intenta de nuevo.");
}

async function loadApod(date) {
    if (requestController) requestController.abort();
    requestController = null;

    if (!date) {
        clearApod();
        setStatus("Selecciona una fecha para cargar la imagen astronómica.");
        return;
    }

    if (date < EARLIEST_APOD_DATE || date > today) {
        clearApod();
        setStatus("Elige una fecha entre el 16 de junio de 1995 y hoy.", "error");
        return;
    }

    requestController = new AbortController();
    const controller = requestController;
    const timeoutId = window.setTimeout(() => {
        if (requestController !== controller || controller.signal.aborted) return;
        controller.abort();
        clearApod();
        setStatus("NASA tardó demasiado en responder. Intenta de nuevo más tarde.", "error");
    }, 15000);
    clearApod();
    setStatus("Buscando la imagen de NASA para esa fecha…", "loading");

    try {
        const data = await findApodByDate(date, controller.signal);
        if (controller.signal.aborted) return;
        if (!data) {
            throw new Error(`No se encontró una imagen APOD para ${formatDate(date)}.`);
        }
        if (data.media_type !== "image") {
            throw new Error("NASA publicó un video, no una imagen, para esa fecha.");
        }
        if (!data.hdurl) {
            throw new Error("NASA no proporcionó el archivo de imagen para esa fecha.");
        }

        currentApod = {
            date: data.date,
            title: data.title,
            media_type: data.media_type,
            url: data.hdurl,
            copyright: data.credit || data.copyright || ""
        };
        const apod = currentApod;
        cardImage.crossOrigin = "anonymous";
        cardImage.onload = () => {
            if (currentApod !== apod) return;
            cardImage.hidden = false;
            placeholder.hidden = true;
            downloadButton.disabled = false;
            setStatus("Imagen lista. Personaliza el mensaje o descarga tu tarjeta.");
        };
        cardImage.onerror = () => {
            if (currentApod !== apod) return;
            clearApod();
            setStatus("La imagen de NASA no se pudo cargar. Intenta de nuevo más tarde.", "error");
        };
        cardImage.src = apod.url;

        imageCaption.textContent = apod.title;
        const credit = plainText(apod.copyright);
        imageCredit.textContent = credit
            ? `Crédito de la imagen: ${credit}`
            : "Imagen: NASA APOD";
        cardDate.textContent = formatDate(apod.date);
    } catch (error) {
        if (error.name === "AbortError") return;
        clearApod();
        setStatus(`No se pudo obtener la imagen: ${error.message}`, "error");
    } finally {
        window.clearTimeout(timeoutId);
    }
}

function drawWrappedText(context, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = text.split(/\s+/);
    const lines = [];
    let line = "";

    for (const word of words) {
        const nextLine = line ? `${line} ${word}` : word;
        if (context.measureText(nextLine).width > maxWidth && line) {
            lines.push(line);
            line = word;
        } else {
            line = nextLine;
        }
    }
    if (line) lines.push(line);

    const visibleLines = lines.slice(0, maxLines);
    visibleLines.forEach((textLine, index) => {
        context.fillText(textLine, x, y + index * lineHeight, maxWidth);
    });
    return visibleLines.length * lineHeight;
}

function drawCoverImage(context, image, width, height) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const cropWidth = width / scale;
    const cropHeight = height / scale;
    const sourceX = (image.naturalWidth - cropWidth) / 2;
    const sourceY = (image.naturalHeight - cropHeight) / 2;

    context.drawImage(
        image,
        sourceX,
        sourceY,
        cropWidth,
        cropHeight,
        0,
        0,
        width,
        height
    );
}

async function downloadCard() {
    if (!currentApod || !cardImage.complete || !cardImage.naturalWidth) {
        setStatus("Primero carga una imagen para la fecha seleccionada.", "error");
        return;
    }

    downloadButton.disabled = true;
    setStatus("Preparando tu tarjeta…", "loading");

    try {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Este navegador no permite crear la imagen.");

        canvas.width = 1200;
        canvas.height = 900;
        drawCoverImage(context, cardImage, canvas.width, canvas.height);

        const overlay = context.createLinearGradient(0, 0, 0, canvas.height);
        overlay.addColorStop(0, "rgba(4, 5, 22, 0.2)");
        overlay.addColorStop(0.42, "rgba(4, 5, 22, 0.26)");
        overlay.addColorStop(1, "rgba(4, 5, 22, 0.86)");
        context.fillStyle = overlay;
        context.fillRect(0, 0, canvas.width, canvas.height);

        const name = nameInput.value.trim();
        const relationship = relationshipSelect.value;
        const heading = cardHeading.textContent;
        const dedication = cardDedication.textContent;

        context.textAlign = "center";
        context.fillStyle = "#fff";
        context.shadowColor = "rgba(0, 0, 0, 0.7)";
        context.shadowBlur = 12;
        context.font = "600 30px Arial, sans-serif";
        context.fillText(name ? `PARA ${name.toUpperCase()} · ${relationship.toUpperCase()}` : "PARA ALGUIEN ESPECIAL", 600, 510, 1050);

        context.font = "700 66px Arial, sans-serif";
        const headingHeight = drawWrappedText(context, heading.toUpperCase(), 600, 600, 1060, 76, 2);

        context.font = "400 34px Arial, sans-serif";
        drawWrappedText(context, dedication, 600, 625 + headingHeight, 1000, 42, 2);

        context.shadowBlur = 5;
        context.textAlign = "left";
        context.font = "500 20px Arial, sans-serif";
        context.fillText(`${currentApod.title} · ${formatDate(currentApod.date)}`, 48, 850, 1020);
        context.textAlign = "right";
        context.font = "400 18px Arial, sans-serif";
        context.fillText("NASA APOD", 1152, 850);

        const mimeType = imageFormat.value === "jpeg" ? "image/jpeg" : "image/png";
        const extension = imageFormat.value === "jpeg" ? "jpg" : "png";
        const blob = await new Promise((resolve, reject) => {
            canvas.toBlob((result) => {
                if (result) resolve(result);
                else reject(new Error("No se pudo crear el archivo de imagen."));
            }, mimeType, 0.92);
        });

        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = `tarjeta-nasa-${currentApod.date}.${extension}`;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        setStatus("Tarjeta descargada correctamente.");
    } catch (error) {
        setStatus(`No se pudo descargar la tarjeta: ${error.message}`, "error");
    } finally {
        downloadButton.disabled = !currentApod;
    }
}

form.addEventListener("input", updateCardText);
form.addEventListener("change", (event) => {
    if (event.target === daySelect || event.target === monthSelect || event.target === yearSelect) {
        updateApodForSelectedDate();
    }
    updateCardText();
});
form.addEventListener("submit", (event) => event.preventDefault());
downloadButton.addEventListener("click", downloadCard);

howItWorksButton.addEventListener("click", () => helpDialog.showModal());
closeDialogButton.addEventListener("click", () => helpDialog.close());
helpDialog.addEventListener("click", (event) => {
    if (event.target === helpDialog) helpDialog.close();
});

updateCardText();
updateApodForSelectedDate();