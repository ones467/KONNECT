// ===================================
// KONECT PROFILE SYSTEM
// ===================================

// CHECK LOGIN
let currentUser = JSON.parse(
    sessionStorage.getItem("mrOkayCurrentUser")
);

if (!currentUser) {
    window.location.href = "index.html";
} else {

    const profileName = document.getElementById("profile-name");
    const profileUsername = document.getElementById("profile-username");
    const profileBio = document.getElementById("profile-bio");
    const profilePicture = document.getElementById("profile-picture");

    const editSection = document.getElementById("edit-profile-section");
    const profileMessage = document.getElementById("profile-message");

    // LOAD PROFILE INFORMATION
    function displayProfile() {

        profileName.textContent = currentUser.fullname;
        profileUsername.textContent = "@" + currentUser.username;

        profileBio.textContent =
            currentUser.bio || "No bio added yet.";

        profilePicture.src =
            currentUser.profilePicture ||
            "https://placehold.co/150x150?text=Profile";

    }

    // OPEN EDIT PROFILE
    document.getElementById("edit-profile-button")
        .addEventListener("click", function() {

            document.getElementById("edit-fullname").value =
                currentUser.fullname;

            document.getElementById("edit-username").value =
                currentUser.username;

            document.getElementById("edit-bio").value =
                currentUser.bio || "";

            profileMessage.textContent = "";

            editSection.style.display = "block";

        });

    // CANCEL EDITING
    document.getElementById("cancel-edit")
        .addEventListener("click", function() {

            editSection.style.display = "none";

        });

    // SAVE PROFILE CHANGES
    document.getElementById("profile-form")
        .addEventListener("submit", function(event) {

            event.preventDefault();

            const fullname =
                document.getElementById("edit-fullname").value.trim();

            const username =
                document.getElementById("edit-username").value.trim();

            const bio =
                document.getElementById("edit-bio").value.trim();

            if (!fullname || !username) {
                profileMessage.textContent =
                    "Name and username are required.";
                return;
            }

            let users = JSON.parse(
                localStorage.getItem("mrOkayUsers")
            ) || [];

            const usernameTaken = users.some(function(user) {
                return user.username.toLowerCase() === username.toLowerCase()
                    && user.email.toLowerCase() !== currentUser.email.toLowerCase();
            });

            if (usernameTaken) {
                profileMessage.textContent =
                    "This username is already taken.";
                return;
            }

            // UPDATE USER INFORMATION
            currentUser.fullname = fullname;
            currentUser.username = username;
            currentUser.bio = bio;

            // UPDATE REGISTERED ACCOUNT
            users = users.map(function(user) {

                if (user.email.toLowerCase() === currentUser.email.toLowerCase()) {
                    return {
                        ...user,
                        fullname: fullname,
                        username: username,
                        bio: bio,
                        profilePicture: currentUser.profilePicture || ""
                    };
                }

                return user;

            });

            localStorage.setItem(
                "mrOkayUsers",
                JSON.stringify(users)
            );

            // UPDATE CURRENT SESSION
            sessionStorage.setItem(
                "mrOkayCurrentUser",
                JSON.stringify(currentUser)
            );

            displayProfile();

            editSection.style.display = "none";

            alert("Your profile has been updated!");

        });

    // UPLOAD PROFILE PICTURE
    document.getElementById("picture-upload")
        .addEventListener("change", function(event) {

            const file = event.target.files[0];

            if (!file) return;

            if (!file.type.startsWith("image/")) {
                alert("Please select an image.");
                return;
            }

            if (file.size > 2 * 1024 * 1024) {
                alert("Please choose an image smaller than 2 MB.");
                event.target.value = "";
                return;
            }

            const reader = new FileReader();

            reader.onload = function() {

                currentUser.profilePicture = reader.result;

                let users = JSON.parse(
                    localStorage.getItem("mrOkayUsers")
                ) || [];

                users = users.map(function(user) {

                    if (user.email.toLowerCase() === currentUser.email.toLowerCase()) {
                        return {
                            ...user,
                            profilePicture: reader.result
                        };
                    }

                    return user;

                });

                localStorage.setItem(
                    "mrOkayUsers",
                    JSON.stringify(users)
                );

                sessionStorage.setItem(
                    "mrOkayCurrentUser",
                    JSON.stringify(currentUser)
                );

                displayProfile();

            };

            reader.readAsDataURL(file);

        });

    // DISPLAY MY POSTS
    function displayMyPosts() {

        const container =
            document.getElementById("my-posts-container");

        container.innerHTML = "";

        const allPosts = JSON.parse(
            localStorage.getItem("mrOkayPosts")
        ) || [];

        const myPosts = allPosts.filter(function(post) {
            return post.email.toLowerCase() === currentUser.email.toLowerCase();
        });

        if (myPosts.length === 0) {

            container.textContent = "You haven't published any posts yet.";

            return;

        }

        myPosts.forEach(function(post) {

            const postCard = document.createElement("div");
            postCard.className = "profile-post";

            const author = document.createElement("h4");
            author.textContent = post.author;

            const message = document.createElement("p");
            message.textContent = post.message;

            const date = document.createElement("small");
            date.textContent = new Date(post.createdAt).toLocaleString();

            postCard.appendChild(author);
            postCard.appendChild(message);
            postCard.appendChild(date);

            container.appendChild(postCard);

        });

    }

    // INITIAL DISPLAY
    displayProfile();
    displayMyPosts();

}