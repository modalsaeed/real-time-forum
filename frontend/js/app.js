document.addEventListener("DOMContentLoaded", () => {
    const app = document.getElementById("app");
    
    function loadPage(page) {
        fetch(`pages/${page}.html`)
            .then(response => response.text())
            .then(html => {
                app.innerHTML = html;
                attachPageScripts(page);
            })
            .catch(error => console.error("Error loading page:", error));
    }
    
    function attachPageScripts(page) {
        const script = document.createElement("script");
        script.src = `js/${page}.js`;
        script.onload = () => console.log(`${page}.js loaded`);
        document.body.appendChild(script);
    }
    
    window.navigateTo = (page) => {
        history.pushState({ page }, "", `#${page}`);
        loadPage(page);
    };
    
    window.addEventListener("popstate", (event) => {
        if (event.state && event.state.page) {
            loadPage(event.state.page);
        }
    });
    
    const initialPage = location.hash.substring(1) || "login";
    loadPage(initialPage);
});
