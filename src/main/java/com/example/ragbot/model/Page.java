package com.example.ragbot.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Page {
    private String url;
    private String title;
    private String text;
    private String rawHtml;
    private List<String> links;
}
