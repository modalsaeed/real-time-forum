document.addEventListener("DOMContentLoaded", () => {
    console.log("Frontend loaded successfully!");
});


document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("authToken");

    if (token) {
        console.log("User is logged in.");
        document.getElementById("auth-section").style.display = "none";
        // You can add more UI updates here, like showing a "Logout" button
    } else {
        console.log("User is not logged in.");
    }
});
