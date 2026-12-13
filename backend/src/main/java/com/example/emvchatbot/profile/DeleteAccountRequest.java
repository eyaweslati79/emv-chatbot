package com.example.emvchatbot.profile;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/** Deleting an account is irreversible, so the password is re-checked first. */
@Data
public class DeleteAccountRequest {

    @NotBlank(message = "Current password is required")
    private String currentPassword;
}
