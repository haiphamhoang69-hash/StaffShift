
const requestType = document.getElementById("requestType");
const targetEmployeeGroup = document.getElementById("targetEmployeeGroup");
const targetEmployeeId = document.getElementById("targetEmployeeId");

function updateRequestForm() {
    const isSwap = requestType.value === "swap";

    targetEmployeeGroup.style.display = isSwap ? "block" : "none";
    targetEmployeeId.required = isSwap;

    if (!isSwap) {
        targetEmployeeId.value = "";
    }
}

requestType.addEventListener("change", updateRequestForm);

updateRequestForm();
