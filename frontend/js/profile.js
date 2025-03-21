document.addEventListener("DOMContentLoaded", () => {
    async function fetchUserProfile() {
        const token = localStorage.getItem("token");
        if (!token) return navigateTo("login");
        
        try {
            const response = await fetch("/users/me", {
                method: "GET",
                headers: { "Authorization": `Bearer ${token}` }
            });
            
            const user = await response.json();
            if (response.ok) {
                document.getElementById("profile-username").textContent = user.username;
                document.getElementById("profile-email").textContent = user.email;
                document.getElementById("profile-birthdate").textContent = user.birthdate;
                document.getElementById("profile-gender").textContent = user.gender;
                document.getElementById("profile-first-name").textContent = user.first_name;
                document.getElementById("profile-last-name").textContent = user.last_name;
                document.getElementById("profile-join-date").textContent = user.join_date;
                document.querySelector("#profile-page img").src = user.image_path;
            } else {
                alert("Failed to fetch profile");
                navigateTo("login");
            }
        } catch (error) {
            console.error("Profile fetch error:", error);
            navigateTo("login");
        }
    }
    
    function navigateTo(page) {
        history.pushState({ page }, "", `#${page}`);
        loadPage(page);
    }

    function loadPage(page) {
        if (page === "profile") {
            fetchUserProfile();
        }
    }

    if (location.hash === "#profile") {
        fetchUserProfile();
    }

    window.addEventListener("hashchange", () => {
        if (location.hash === "#profile") {
            fetchUserProfile();
        }
    });
});
