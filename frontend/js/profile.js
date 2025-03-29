// profile.js

let currentUserProfile = null;

// Fetch current user's profile
async function fetchCurrentUserProfile() {
    try {
        const response = await fetchWithAuth('/api/users/me');
        const result = await response.json();
        if (result.status === 'success') {
            currentUserProfile = result.data;
            return currentUserProfile;
        } else {
            console.error('Failed to fetch user profile');
            return null;
        }
    } catch (error) {
        console.error('Error fetching user profile:', error);
        return null;
    }
}

// Fetch profile by user ID
async function fetchUserProfile(userId) {
    try {
        const response = await fetchWithAuth(`/api/users/${userId}`);
        const result = await response.json();
        if (result.status === 'success') {
            return result.data;
        } else {
            console.error('Failed to fetch user profile');
            return null;
        }
    } catch (error) {
        console.error('Error fetching user profile:', error);
        return null;
    }
}

// Load profile page
function loadProfilePage(userId = null) {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
        <h2>Profile</h2>
        <div id="profile-container">
            <div id="profile-image"></div>
            <div id="profile-info"></div>
            <div id="profile-stats"></div>
        </div>
    `;

    // Load either current user's profile or specified user's profile
    const profilePromise = userId ? fetchUserProfile(userId) : fetchCurrentUserProfile();
    
    profilePromise.then(profile => {
        if (profile) {
            displayProfile(profile);
        }
    });
}

// Display profile information
function displayProfile(profile) {
    const profileImage = document.getElementById('profile-image');
    const profileInfo = document.getElementById('profile-info');
    const profileStats = document.getElementById('profile-stats');

    // Display profile image
    profileImage.innerHTML = `
        <img src="${profile.image_path}" alt="Profile picture" class="profile-picture">
    `;

    // Display basic information
    profileInfo.innerHTML = `
        <h3>${profile.username}</h3>
        <p><strong>Name:</strong> ${profile.first_name} ${profile.last_name}</p>
        <p><strong>Email:</strong> ${profile.email}</p>
        <p><strong>Gender:</strong> ${profile.gender}</p>
        <p><strong>Age:</strong> ${profile.age}</p>
        <p><strong>Birth Date:</strong> ${new Date(profile.birthdate).toLocaleDateString()}</p>
        <p><strong>Joined:</strong> ${new Date(profile.join_date).toLocaleDateString()}</p>
    `;

    // Profile stats could be expanded with additional API data
    profileStats.innerHTML = `
        <h4>Activity Stats</h4>
        <div class="stats-container">
            <div class="stat">
                <span class="stat-label">Member for</span>
                <span class="stat-value">${calculateMemberDuration(profile.join_date)}</span>
            </div>
        </div>
    `;
}

// Calculate how long a user has been a member
function calculateMemberDuration(joinDate) {
    const joined = new Date(joinDate);
    const now = new Date();
    const diffTime = Math.abs(now - joined);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 30) {
        return `${diffDays} days`;
    } else if (diffDays < 365) {
        const months = Math.floor(diffDays / 30);
        return `${months} month${months > 1 ? 's' : ''}`;
    } else {
        const years = Math.floor(diffDays / 365);
        return `${years} year${years > 1 ? 's' : ''}`;
    }
}

// Update profile image
async function updateProfileImage(formData) {
    try {
        const response = await fetchWithAuth('/api/users/me/image', {
            method: 'POST',
            body: formData
        });
        const result = await response.json();
        if (result.status === 'success') {
            await fetchCurrentUserProfile();
            loadProfilePage();
            return true;
        }
        return false;
    } catch (error) {
        console.error('Error updating profile image:', error);
        return false;
    }
}

// Export functions to global scope
window.loadProfilePage = loadProfilePage;
window.fetchCurrentUserProfile = fetchCurrentUserProfile;
window.fetchUserProfile = fetchUserProfile;
window.updateProfileImage = updateProfileImage;