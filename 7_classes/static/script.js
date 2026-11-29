class Person {
    constructor(lastName, firstName, middleName, birthDate, phone, email) {
        this.lastName = lastName;
        this.firstName = firstName;
        this.middleName = middleName;
        this.birthDate = birthDate;
        this.phone = phone;
        this.email = email;
    }

    get lastName() {
        return this._lastName;
    }

    set lastName(value) {
        this._lastName = value;
    }

    get firstName() {
        return this._firstName;
    }

    set firstName(value) {
        this._firstName = value;
    }

    get middleName() {
        return this._middleName;
    }

    set middleName(value) {
        this._middleName = value;
    }

    get birthDate() {
        return this._birthDate;
    }

    set birthDate(value) {
        if (value > new Date().toISOString().split("T")[0]) {
            throw new Error("Birth date cannot be in the future.");
        }
        this._birthDate = value;
    }

    get phone() {
        return this._phone;
    }

    set phone(value) {
        const phonePattern = /^[+]?[0-9 \-]{10,20}$/;
        if (!phonePattern.test(value)) {
            throw new Error("Invalid phone format.");
        }
        this._phone = value;
    }

    get email() {
        return this._email;
    }

    set email(value) {
        const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!emailPattern.test(value)) {
            throw new Error("Invalid email format.");
        }
        this._email = value;
    }

    getTableRow() {
        const HTMLescaping = (str) => {
            const div = document.createElement("div");
            div.textContent = str;
            return div.innerHTML;
        };

        return `<tr>
                <td>${HTMLescaping(this.lastName)}</td>
                <td>${HTMLescaping(this.firstName)}</td>
                <td>${HTMLescaping(this.middleName)}</td>
                <td>${HTMLescaping(this.birthDate)}</td>
                <td>${HTMLescaping(this.phone)}</td>
                <td>${HTMLescaping(this.email)}</td>
                </tr>`;
    }
}

function addStudent() {
    let lastName = document.getElementById("lastName").value;
    let firstName = document.getElementById("firstName").value;
    let middleName = document.getElementById("middleName").value;
    let birthDate = document.getElementById("birthDate").value;
    let phone = document.getElementById("phone").value;
    let email = document.getElementById("email").value;

    try {
        let student = new Person(
            lastName,
            firstName,
            middleName,
            birthDate,
            phone,
            email,
        );

        const tableBody = document.getElementById("tableBody");
        tableBody.innerHTML += student.getTableRow();
    } catch (error) {
        alert(error.message);
        return false;
    }

    document.getElementById("lastName").value = "";
    document.getElementById("firstName").value = "";
    document.getElementById("middleName").value = "";
    document.getElementById("birthDate").value = "";
    document.getElementById("phone").value = "";
    document.getElementById("email").value = "";

    return false;
}
