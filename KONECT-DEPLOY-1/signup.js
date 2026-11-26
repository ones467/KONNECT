import { createClient } from 
'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabaseUrl = 'https://jraqdcwehucurholwuyl.supabase.co';
const supabaseKey = 'sb_publishable_qHq-gx_bK3px7UR94ID93A_ggGZPeby';

const supabase = createClient(supabaseUrl, supabaseKey);

document.getElementById("signup-form").addEventListener("submit", async function(event) {

    event.preventDefault();

    const fullname = document.getElementById("fullname").value.trim();
    const username = document.getElementById("username").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    const confirmPassword = document.getElementById("confirm-password").value;

    const message = document.getElementById("signup-message");

    if (password !== confirmPassword) {
        message.textContent = "Passwords do not match!";
        return;
    }

    if (!fullname || !username || !email || !password) {
        message.textContent = "Please fill in all fields.";
        return;
    }

    message.textContent = "Creating your KONNECT account...";

    const { data, error } = await supabase.auth.signUp({
        email: email,
        password: password,
       options: {
    emailRedirectTo: 'https://incomparable-mandazi-614dcf.netlify.app/index.html',
    data: {
        fullname: fullname,
        username: username
    }
}
    });

    if (error) {
        message.textContent = error.message;
        console.error("Signup error:", error);
        return;
    }

    if (data.user && !data.session) {
        message.textContent =
            "Account created! Please check your email to confirm your account.";
        return;
    }

    if (data.user) {
        message.textContent = "Account created successfully!";

        setTimeout(() => {
            window.location.href = "index.html";
        }, 1500);
    }

});