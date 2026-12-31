const API_URL = "http://localhost:3000";
let doctors = [];
let patients = [];
let editingDoctorId = null;
let selectedDoctor = null;
let servingTimerInterval = null;

function getTodayDate() {
    let today = new Date();
    let month = String(today.getMonth() + 1).padStart(2, "0");
    let day = String(today.getDate()).padStart(2, "0");
    return today.getFullYear() + "-" + month + "-" + day;
}

function getTodayPatients() {
    return patients.filter(function(patient) {
        return patient.date === getTodayDate();
    });
}

function getDoctor(id) {
    return doctors.find(function(doctor) {
        return String(doctor.id) === String(id);
    });
}

function getDoctorTokens(doctor) {
    return getTodayPatients().filter(function(patient) {
        return String(patient.doctorId) === String(doctor.id);
    });
}

async function apiRequest(path, method, data) {
    let options = { method: method || "GET" };
    if (data) {
        options.headers = { "Content-Type": "application/json" };
        options.body = JSON.stringify(data);
    }

    let response = await fetch(API_URL + path, options);
    if (!response.ok) {
        throw new Error("Request failed (" + response.status + "). Please try again.");
    }
    if (response.status === 204) {
        return null;
    }
    return response.json();
}

function showMessage(elementId, message, kind) {
    let element = document.getElementById(elementId);
    if (!element) {
        return;
    }
    element.textContent = message;
    element.className = message ? "alert alert-" + (kind || "danger") : "";
}

function formatTime(time) {
    if (!time) {
        return "Not set";
    }
    let parts = time.split(":");
    let hour = Number(parts[0]);
    let suffix = hour >= 12 ? "pm" : "am";
    let displayHour = hour % 12 || 12;
    return displayHour + (parts[1] === "00" ? "" : ":" + parts[1]) + " " + suffix;
}

function setUpTheme() {
    let button = document.getElementById("themeButton");
    if (localStorage.getItem("theme") === "dark") {
        document.body.classList.add("dark-mode");
    }
    if (!button) {
        return;
    }
    button.textContent = document.body.classList.contains("dark-mode") ? "Light" : "Dark";
    button.addEventListener("click", function() {
        document.body.classList.toggle("dark-mode");
        let isDark = document.body.classList.contains("dark-mode");
        localStorage.setItem("theme", isDark ? "dark" : "light");
        button.textContent = isDark ? "Light" : "Dark";
    });
}

function displayDoctors() {
    displayDoctorCards();
    displayDoctorSelects();
    displayDoctorTable();
}

function displayDoctorCards() {
    let container = document.getElementById("doctorCards");
    if (!container) {
        return;
    }
    container.innerHTML = "";

    let search = (document.getElementById("doctorSearch") || {}).value || "";
    let specialityFilter = (document.getElementById("specialityFilter") || {}).value || "";
    let filteredDoctors = doctors.filter(function(doctor) {
        let matchesSearch = doctor.name.toLowerCase().includes(search.trim().toLowerCase());
        let matchesSpeciality = !specialityFilter || doctor.speciality === specialityFilter;
        return matchesSearch && matchesSpeciality;
    });

    if (filteredDoctors.length === 0) {
        container.innerHTML = '<p class="text-muted">No doctors match your search.</p>';
        return;
    }

    filteredDoctors.forEach(function(doctor) {
        let used = getDoctorTokens(doctor).length;
        let limit = Number(doctor.limit);
        let isFull = used >= limit;
        let column = document.createElement("div");
        column.className = "col-sm-6 col-lg-4";
        let card = document.createElement("article");
        card.className = "card doctor-card h-100";
        let body = document.createElement("div");
        body.className = "card-body";

        let name = document.createElement("h2");
        name.className = "h5 mb-1";
        name.textContent = doctor.name;
        let speciality = document.createElement("p");
        speciality.className = "doctor-speciality mb-2";
        speciality.textContent = doctor.speciality + " · " + formatTime(doctor.from) + " to " + formatTime(doctor.to);
        let fee = document.createElement("p");
        fee.className = "small text-muted mb-2";
        fee.textContent = "Fee Rs " + Number(doctor.fee).toLocaleString();
        let progress = document.createElement("div");
        progress.className = "progress doctor-progress";
        progress.setAttribute("role", "progressbar");
        progress.setAttribute("aria-label", "Tokens used for " + doctor.name);
        progress.setAttribute("aria-valuenow", Math.min(used, limit));
        progress.setAttribute("aria-valuemin", "0");
        progress.setAttribute("aria-valuemax", limit);
        let bar = document.createElement("div");
        bar.className = "progress-bar" + (isFull ? " bg-danger" : "");
        bar.style.width = Math.min(used / limit * 100, 100) + "%";
        progress.appendChild(bar);

        let footer = document.createElement("div");
        footer.className = "doctor-card-footer";
        let count = document.createElement("span");
        count.className = "small text-muted";
        count.textContent = used + " of " + limit + " tokens";
        let button = document.createElement("button");
        button.type = "button";
        button.className = isFull ? "btn btn-outline-secondary btn-sm" : "btn btn-primary btn-sm";
        button.textContent = isFull ? "Full today" : "Book";
        button.disabled = isFull;
        button.setAttribute("data-doctor-id", doctor.id);
        footer.append(count, button);
        body.append(name, speciality, fee, progress, footer);
        card.appendChild(body);
        column.appendChild(card);
        container.appendChild(column);
    });
}

function displayDoctorSelects() {
    let specialitySelect = document.getElementById("specialityFilter");
    if (specialitySelect) {
        let selected = specialitySelect.value;
        let specialities = [];
        doctors.forEach(function(doctor) {
            if (!specialities.includes(doctor.speciality)) {
                specialities.push(doctor.speciality);
            }
        });
        specialitySelect.innerHTML = '<option value="">All specialities</option>';
        specialities.forEach(function(speciality) {
            let option = document.createElement("option");
            option.value = speciality;
            option.textContent = speciality;
            specialitySelect.appendChild(option);
        });
        specialitySelect.value = selected;
    }

    let doctorFilter = document.getElementById("patientDoctorFilter");
    if (doctorFilter) {
        let selectedDoctorId = doctorFilter.value;
        doctorFilter.innerHTML = '<option value="">All doctors</option>';
        doctors.forEach(function(doctor) {
            let option = document.createElement("option");
            option.value = doctor.id;
            option.textContent = doctor.name;
            doctorFilter.appendChild(option);
        });
        doctorFilter.value = selectedDoctorId;
    }
}

function displayDoctorTable() {
    let list = document.getElementById("doctorList");
    if (!list) {
        return;
    }
    list.innerHTML = "";

    doctors.forEach(function(doctor) {
        let row = document.createElement("tr");
        [
            doctor.name,
            doctor.speciality,
            formatTime(doctor.from) + " to " + formatTime(doctor.to),
            "Rs " + Number(doctor.fee).toLocaleString(),
            doctor.limit
        ].forEach(function(value) {
            let cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        let actionCell = document.createElement("td");
        actionCell.className = "text-nowrap";
        let editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "btn btn-outline-primary btn-sm me-1";
        editButton.textContent = "Edit";
        editButton.setAttribute("data-action", "edit");
        editButton.setAttribute("data-doctor-id", doctor.id);
        let deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "btn btn-outline-danger btn-sm";
        deleteButton.textContent = "Delete";
        deleteButton.setAttribute("data-action", "delete");
        deleteButton.setAttribute("data-doctor-id", doctor.id);
        actionCell.append(editButton, deleteButton);
        row.appendChild(actionCell);
        list.appendChild(row);
    });

    if (doctors.length === 0) {
        list.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No doctors have been added.</td></tr>';
    }
}

function openBooking(doctor) {
    selectedDoctor = doctor;
    document.getElementById("bookingTitle").textContent = "Token for " + doctor.name;
    document.getElementById("bookingDoctorInfo").textContent =
        "Fee Rs " + Number(doctor.fee).toLocaleString() + " · Pay at the counter";
    document.getElementById("registrationMessage").textContent = "";
    document.getElementById("patientForm").reset();
    document.getElementById("bookingDialog").showModal();
    document.getElementById("name").focus();
}

async function registerPatient(event) {
    event.preventDefault();
    let name = document.getElementById("name").value.trim();
    let phone = document.getElementById("phone").value.trim();
    let message = document.getElementById("registrationMessage");
    if (!name || !/^03\d{9}$/.test(phone)) {
        message.textContent = "Enter a patient name and an 11-digit phone number starting with 03.";
        return;
    }

    try {
        let latestData = await Promise.all([
            apiRequest("/doctors"),
            apiRequest("/tokens")
        ]);
        let currentDoctor = latestData[0].find(function(doctor) {
            return String(doctor.id) === String(selectedDoctor.id);
        });
        if (!currentDoctor) {
            message.textContent = "This doctor is no longer available. Close this form and choose another doctor.";
            return;
        }
        selectedDoctor = currentDoctor;
        let todayPatients = latestData[1].filter(function(patient) {
            return patient.date === getTodayDate();
        });
        let doctorTokens = todayPatients.filter(function(patient) {
            return String(patient.doctorId) === String(currentDoctor.id);
        });
        if (doctorTokens.length >= Number(currentDoctor.limit)) {
            message.textContent = "This doctor has reached today's token limit.";
            return;
        }
        let todayNumbers = todayPatients.map(function(patient) {
            return Number(patient.number) || 0;
        });
        let nextNumber = todayNumbers.length ? Math.max.apply(null, todayNumbers) + 1 : 1;
        await apiRequest("/tokens", "POST", {
            doctorId: String(selectedDoctor.id),
            number: nextNumber,
            date: getTodayDate(),
            patient: name,
            phone: phone,
            fee: Number(selectedDoctor.fee),
            status: "waiting"
        });
        await loadData();
        document.getElementById("bookingDialog").close();
        showMessage("pageMessage", "Token " + nextNumber + " booked for " + name + ".", "success");
        displayDoctorCards();
    } catch (error) {
        message.textContent = error.message;
    }
}

async function saveDoctor(event) {
    event.preventDefault();
    let name = document.getElementById("doctorName").value.trim();
    let speciality = document.getElementById("specialization").value.trim();
    let from = document.getElementById("fromTime").value;
    let to = document.getElementById("toTime").value;
    let fee = Number(document.getElementById("fee").value);
    let limit = Number(document.getElementById("dailyLimit").value);
    let message = document.getElementById("doctorFormMessage");

    if (!name || !speciality || !from || !to || !Number.isFinite(fee) || fee < 0 ||
        from >= to || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        message.textContent = "Enter a name, speciality, valid timings and fee, and a token limit from 1 to 100.";
        return;
    }

    let doctor = { name: name, speciality: speciality, from: from, to: to, fee: fee, limit: limit };
    try {
        if (editingDoctorId) {
            await apiRequest("/doctors/" + editingDoctorId, "PATCH", doctor);
            message.textContent = "Doctor updated.";
        } else {
            await apiRequest("/doctors", "POST", doctor);
            message.textContent = "Doctor added.";
        }
        message.className = "mt-3 mb-0 text-success";
        resetDoctorForm();
        await loadData();
    } catch (error) {
        message.textContent = error.message;
        message.className = "mt-3 mb-0 text-danger";
    }
}

function startDoctorEdit(id) {
    let doctor = getDoctor(id);
    if (!doctor) {
        return;
    }
    editingDoctorId = doctor.id;
    document.getElementById("doctorName").value = doctor.name;
    document.getElementById("specialization").value = doctor.speciality;
    document.getElementById("fromTime").value = doctor.from;
    document.getElementById("toTime").value = doctor.to;
    document.getElementById("fee").value = doctor.fee;
    document.getElementById("dailyLimit").value = doctor.limit;
    document.getElementById("doctorFormTitle").textContent = "Edit doctor";
    document.querySelector("#doctorForm button[type=submit]").textContent = "Save changes";
    document.getElementById("cancelDoctorEdit").classList.remove("d-none");
    document.getElementById("doctorName").focus();
}

function resetDoctorForm() {
    editingDoctorId = null;
    let form = document.getElementById("doctorForm");
    if (form) {
        form.reset();
    }
    let title = document.getElementById("doctorFormTitle");
    if (title) {
        title.textContent = "Add doctor";
        document.querySelector("#doctorForm button[type=submit]").textContent = "Add Doctor";
        document.getElementById("cancelDoctorEdit").classList.add("d-none");
    }
}

async function deleteDoctor(id) {
    let doctor = getDoctor(id);
    if (!doctor || !window.confirm("Delete " + doctor.name + "?")) {
        return;
    }
    try {
        await apiRequest("/doctors/" + id, "DELETE");
        if (String(editingDoctorId) === String(id)) {
            resetDoctorForm();
        }
        await loadData();
        showMessage("pageMessage", "Doctor deleted.", "success");
    } catch (error) {
        showMessage("pageMessage", error.message);
    }
}

function getPatientFee(patient) {
    if (patient.fee !== undefined) {
        return Number(patient.fee);
    }
    let doctor = getDoctor(patient.doctorId);
    return doctor ? Number(doctor.fee) : 0;
}

function displayPatients() {
    let list = document.getElementById("patientList");
    if (!list) {
        return;
    }

    let todayPatients = getTodayPatients();
    updateTodayStatistics(todayPatients);
    let search = (document.getElementById("patientSearch").value || "").trim().toLowerCase();
    let doctorId = document.getElementById("patientDoctorFilter").value;
    let status = document.getElementById("patientStatusFilter").value;
    let filteredPatients = todayPatients.filter(function(patient) {
        let matchesSearch = patient.patient.toLowerCase().includes(search) ||
            patient.phone.includes(search);
        let matchesDoctor = !doctorId || String(patient.doctorId) === doctorId;
        let matchesStatus = !status || patient.status === status;
        return matchesSearch && matchesDoctor && matchesStatus;
    });
    list.innerHTML = "";

    filteredPatients.sort(function(first, second) {
        return Number(first.number) - Number(second.number);
    }).forEach(function(patient) {
        let row = document.createElement("tr");
        let doctor = getDoctor(patient.doctorId);
        [patient.number, patient.patient, doctor ? doctor.name : "Doctor removed",
            "Rs " + getPatientFee(patient).toLocaleString()].forEach(function(value) {
            let cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        let statusCell = document.createElement("td");
        let statusSelect = document.createElement("select");
        statusSelect.className = "form-select form-select-sm status-select";
        statusSelect.setAttribute("aria-label", "Status for " + patient.patient);
        statusSelect.setAttribute("data-patient-id", patient.id);
        [
            ["waiting", "Waiting"],
            ["serving", "Serving"],
            ["seen", "Seen"]
        ].forEach(function(statusOption) {
            let option = document.createElement("option");
            option.value = statusOption[0];
            option.textContent = statusOption[1];
            statusSelect.appendChild(option);
        });
        statusSelect.value = patient.status;
        statusCell.appendChild(statusSelect);
        row.appendChild(statusCell);

        let actionCell = document.createElement("td");
        let deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "btn btn-outline-danger btn-sm";
        deleteButton.textContent = "Delete";
        deleteButton.setAttribute("data-action", "delete");
        deleteButton.setAttribute("data-patient-id", patient.id);
        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);
        list.appendChild(row);
    });

    if (filteredPatients.length === 0) {
        list.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No patients match these filters.</td></tr>';
    }
}

function updateTodayStatistics(todayPatients) {
    let waiting = document.getElementById("waitingPatients");
    if (!waiting) {
        return;
    }
    document.getElementById("totalPatients").textContent = todayPatients.length;
    waiting.textContent = todayPatients.filter(function(patient) {
        return patient.status === "waiting";
    }).length;
    document.getElementById("servingPatients").textContent = todayPatients.filter(function(patient) {
        return patient.status === "serving";
    }).length;
    let collected = todayPatients.filter(function(patient) {
        return patient.status === "seen";
    }).reduce(function(total, patient) {
        return total + getPatientFee(patient);
    }, 0);
    document.getElementById("feeTotal").textContent = "Rs " + collected.toLocaleString();
}

function displayServing() {
    let currentToken = document.getElementById("currentToken");
    if (!currentToken) {
        return;
    }
    let todayPatients = getTodayPatients().sort(function(first, second) {
        return Number(first.number) - Number(second.number);
    });
    let currentPatient = todayPatients.find(function(patient) {
        return patient.status === "serving";
    });
    let upcoming = document.getElementById("upcomingTokens");
    upcoming.innerHTML = "";

    if (currentPatient) {
        currentToken.textContent = currentPatient.number;
        document.getElementById("currentName").textContent = currentPatient.patient;
        let doctor = getDoctor(currentPatient.doctorId);
        document.getElementById("currentDoctor").textContent = doctor ? doctor.name : "Doctor removed";
        showServingTime(currentPatient);
    } else {
        currentToken.textContent = "--";
        document.getElementById("currentName").textContent = "No patient is currently being served";
        document.getElementById("currentDoctor").textContent = "";
        document.getElementById("servingTimer").textContent = "";
        if (servingTimerInterval) {
            clearInterval(servingTimerInterval);
            servingTimerInterval = null;
        }
    }

    let waitingPatients = todayPatients.filter(function(patient) {
        return patient.status === "waiting";
    });
    if (waitingPatients.length === 0) {
        let emptyItem = document.createElement("li");
        emptyItem.className = "list-group-item text-muted";
        emptyItem.textContent = "No waiting patients.";
        upcoming.appendChild(emptyItem);
        return;
    }
    waitingPatients.forEach(function(patient) {
        let item = document.createElement("li");
        item.className = "list-group-item d-flex justify-content-between";
        let doctor = getDoctor(patient.doctorId);
        item.textContent = patient.number + " · " + patient.patient + " — " + (doctor ? doctor.name : "Doctor removed");
        upcoming.appendChild(item);
    });
}

function showServingTime(patient) {
    let timer = document.getElementById("servingTimer");
    if (!timer) {
        return;
    }
    if (servingTimerInterval) {
        clearInterval(servingTimerInterval);
    }
    function update() {
        let start = patient.servingSince ? new Date(patient.servingSince).getTime() : Date.now();
        let seconds = Math.max(0, Math.floor((Date.now() - start) / 1000));
        let minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
        let remainder = String(seconds % 60).padStart(2, "0");
        timer.textContent = "Inside for " + minutes + ":" + remainder;
    }
    update();
    servingTimerInterval = setInterval(update, 1000);
}

async function updatePatientStatus(id, status) {
    try {
        if (status === "serving") {
            let current = getTodayPatients().find(function(patient) {
                return patient.status === "serving" && String(patient.id) !== String(id);
            });
            if (current) {
                await apiRequest("/tokens/" + current.id, "PATCH", { status: "seen" });
            }
        }
        let data = { status: status };
        if (status === "serving") {
            data.servingSince = new Date().toISOString();
        }
        await apiRequest("/tokens/" + id, "PATCH", data);
        await loadData();
    } catch (error) {
        showMessage("pageMessage", error.message);
        await loadData();
    }
}

async function deletePatient(id) {
    if (!window.confirm("Delete this patient token?")) {
        return;
    }
    try {
        await apiRequest("/tokens/" + id, "DELETE");
        await loadData();
    } catch (error) {
        showMessage("pageMessage", error.message);
    }
}

async function callNextPatient() {
    let waiting = getTodayPatients().filter(function(patient) {
        return patient.status === "waiting";
    }).sort(function(first, second) {
        return Number(first.number) - Number(second.number);
    });
    let nextPatient = waiting[0];
    if (!nextPatient) {
        showMessage("queueMessage", "There are no waiting patients.", "info");
        return;
    }

    let current = getTodayPatients().find(function(patient) {
        return patient.status === "serving";
    });
    try {
        if (current) {
            await apiRequest("/tokens/" + current.id, "PATCH", { status: "seen" });
        }
        await apiRequest("/tokens/" + nextPatient.id, "PATCH", {
            status: "serving",
            servingSince: new Date().toISOString()
        });
        await loadData();
        showMessage("queueMessage", "Now calling token " + nextPatient.number + " · " + nextPatient.patient + ".", "success");
    } catch (error) {
        showMessage("queueMessage", error.message);
    }
}

async function loadData() {
    let results = await Promise.all([
        apiRequest("/doctors"),
        apiRequest("/tokens")
    ]);
    doctors = results[0];
    patients = results[1];
    displayDoctors();
    displayPatients();
    displayServing();
}

function setUpEvents() {
    let doctorCards = document.getElementById("doctorCards");
    if (doctorCards) {
        doctorCards.addEventListener("click", function(event) {
            let button = event.target.closest("button[data-doctor-id]");
            if (button && !button.disabled) {
                openBooking(getDoctor(button.getAttribute("data-doctor-id")));
            }
        });
        document.getElementById("doctorSearch").addEventListener("input", displayDoctorCards);
        document.getElementById("specialityFilter").addEventListener("change", displayDoctorCards);
        document.getElementById("patientForm").addEventListener("submit", registerPatient);
        document.getElementById("closeBookingButton").addEventListener("click", function() {
            document.getElementById("bookingDialog").close();
        });
        document.getElementById("cancelBookingButton").addEventListener("click", function() {
            document.getElementById("bookingDialog").close();
        });
        document.getElementById("bookingDialog").addEventListener("click", function(event) {
            if (event.target === event.currentTarget) {
                event.currentTarget.close();
            }
        });
    }

    let doctorForm = document.getElementById("doctorForm");
    if (doctorForm) {
        doctorForm.addEventListener("submit", saveDoctor);
        document.getElementById("cancelDoctorEdit").addEventListener("click", resetDoctorForm);
        document.getElementById("doctorList").addEventListener("click", function(event) {
            let button = event.target.closest("button[data-action]");
            if (!button) {
                return;
            }
            if (button.getAttribute("data-action") === "edit") {
                startDoctorEdit(button.getAttribute("data-doctor-id"));
            } else {
                deleteDoctor(button.getAttribute("data-doctor-id"));
            }
        });
    }

    let patientList = document.getElementById("patientList");
    if (patientList) {
        patientList.addEventListener("change", function(event) {
            if (event.target.matches("select[data-patient-id]")) {
                updatePatientStatus(event.target.getAttribute("data-patient-id"), event.target.value);
            }
        });
        patientList.addEventListener("click", function(event) {
            let button = event.target.closest("button[data-patient-id]");
            if (button) {
                deletePatient(button.getAttribute("data-patient-id"));
            }
        });
        document.getElementById("patientSearch").addEventListener("input", displayPatients);
        document.getElementById("patientDoctorFilter").addEventListener("change", displayPatients);
        document.getElementById("patientStatusFilter").addEventListener("change", displayPatients);
    }

    let nextButton = document.getElementById("callNextButton");
    if (nextButton) {
        nextButton.addEventListener("click", callNextPatient);
    }
}

async function initialize() {
    setUpTheme();
    setUpEvents();
    try {
        await loadData();
    } catch (error) {
        showMessage("pageMessage", error.message + " Start JSON Server with: npx json-server --watch db.json --port 3000");
    }
}

initialize();
