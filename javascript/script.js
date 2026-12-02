document.addEventListener("DOMContentLoaded", function () {
    alert("Jaascript file is connected!")
    // 1. BOOK SEARCH WITH SUGGESTIONS
    const searchInput = document.getElementById("book-search");
    const searchButton = document.getElementById("search-button");
    const bookDetails = document.querySelector(".book-details");

    // Books currently available on this page
    const books = [
        {
            title: "Applied Fluid Mechanics",
            course: "ENG 305",
            keywords: "fluid mechanics hydraulics computational"
        }
    ];

    // Create the suggestion area
    const suggestionBox = document.createElement("div");
    suggestionBox.style.background = "white";
    suggestionBox.style.border = "1px solid #ccc";
    suggestionBox.style.borderRadius = "6px";
    suggestionBox.style.marginTop = "5px";

    searchInput.parentElement.appendChild(suggestionBox);

    function searchBooks() {
        const searchValue = searchInput.value.trim().toLowerCase();

        suggestionBox.innerHTML = "";

        if (searchValue === "") {
            bookDetails.style.display = "";
            return;
        }

        const results = books.filter(function (book) {
            return (
                book.title.toLowerCase().includes(searchValue) ||
                book.course.toLowerCase().includes(searchValue) ||
                book.keywords.toLowerCase().includes(searchValue)
            );
        });

        if (results.length === 0) {
            const message = document.createElement("p");
            message.textContent = "No matching books found.";
            suggestionBox.appendChild(message);
            bookDetails.style.display = "none";
            return;
        }

        bookDetails.style.display = "";

        results.forEach(function (book) {
            const suggestion = document.createElement("button");

            suggestion.type = "button";
            suggestion.textContent =
                book.title + " (" + book.course + ")";

            suggestion.style.display = "block";
            suggestion.style.width = "100%";
            suggestion.style.padding = "10px";
            suggestion.style.textAlign = "left";
            suggestion.style.background = "white";
            suggestion.style.border = "none";
            suggestion.style.cursor = "pointer";

            suggestion.addEventListener("click", function () {
                searchInput.value = book.title;
                suggestionBox.innerHTML = "";
                bookDetails.style.display = "";
                bookDetails.scrollIntoView({
                    behavior: "smooth",
                    block: "center"
                });
            });

            suggestionBox.appendChild(suggestion);
        });
    }

    searchInput.addEventListener("input", searchBooks);
    searchButton.addEventListener("click", searchBooks);

    searchInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            event.preventDefault();
            searchBooks();
        }
    });


    // 2. JOIN GROUP ORDER
    const orderForm = document.querySelector(".checkout-panel form");

    const pickupHub = document.getElementById("pickup-hub");
    const agreement = document.getElementById("escrow-agreement");

    orderForm.addEventListener("submit", function (event) {
        event.preventDefault();

        if (pickupHub.value === "") {
            alert("Please select your campus pickup location.");
            return;
        }

        if (!agreement.checked) {
            alert("Please accept the Direct Escrow terms.");
            return;
        }

        alert(
            "Your group order request has been recorded successfully! This is a demonstration only."
        );
    });


    // 3. LEAVE BATCH / CANCEL RESERVATION
    const cancelLink = document.getElementById("cancel-order");

    cancelLink.addEventListener("click", function (event) {
        event.preventDefault();

        const confirmCancel = confirm(
            "Are you sure you want to leave this group batch?"
        );

        if (confirmCancel) {
            alert(
                "Cancellation demonstration completed. No real reservation was cancelled."
            );
        }
    });

});