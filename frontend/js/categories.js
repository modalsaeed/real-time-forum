let globalCategories = [];

async function fetchCategories() {
    try {
        const response = await fetchWithAuth('/api/categories');
        const result = await response.json();
        if (result.status === 'success') {
            globalCategories = result.data;
            return globalCategories;
        } else {
            console.error('Failed to fetch categories');
            return [];
        }
    } catch (error) {
        console.error('Error fetching categories:', error);
        return [];
    }
}

function createCategoryCheckboxes(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = `
        <div class="categories-section">
            <label>Select Categories:</label>
            <div class="categories-list">
                ${globalCategories.map(category => `
                    <div class="category-checkbox">
                        <input type="checkbox" 
                               id="category-${category.id}" 
                               name="categories" 
                               value="${category.id}"
                               data-description="${category.description}">
                        <label for="category-${category.id}">
                            ${category.name}
                            <span class="category-description">${category.description}</span>
                        </label>
                    </div>
                `).join('')}
            </div>
        </div>
    `;

    // Add tooltips to show category descriptions on hover
    const checkboxes = container.querySelectorAll('.category-checkbox');
    checkboxes.forEach(checkbox => {
        checkbox.addEventListener('mouseenter', (e) => {
            const description = e.currentTarget.querySelector('input').dataset.description;
            if (description) {
                const tooltip = document.createElement('div');
                tooltip.className = 'category-tooltip';
                tooltip.textContent = description;
                e.currentTarget.appendChild(tooltip);
            }
        });

        checkbox.addEventListener('mouseleave', (e) => {
            const tooltip = e.currentTarget.querySelector('.category-tooltip');
            if (tooltip) {
                tooltip.remove();
            }
        });
    });
}

// Expose functions globally
window.fetchCategories = fetchCategories;
window.createCategoryCheckboxes = createCategoryCheckboxes;