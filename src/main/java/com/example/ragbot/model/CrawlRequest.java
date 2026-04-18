package com.example.ragbot.model;

import lombok.Data;

@Data
public class CrawlRequest {
    private String baseUrl;
    private Integer maxPages = 50;
}
