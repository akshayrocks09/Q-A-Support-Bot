package com.example.ragbot.model;

import lombok.Data;

@Data
public class AskRequest {
    private String question;
    private Integer topK = 5;
}
