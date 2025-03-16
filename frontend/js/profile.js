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
                document.getElementById("profile-nickname").textContent = user.nickname;
                document.getElementById("profile-first-name").textContent = user.first_name;
                document.getElementById("profile-last-name").textContent = user.last_name;
                document.getElementById("profile-email").textContent = user.email;
            } else {
                alert("Failed to fetch profile");
                navigateTo("login");
            }
        } catch (error) {
            console.error("Profile fetch error:", error);
            navigateTo("login");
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
