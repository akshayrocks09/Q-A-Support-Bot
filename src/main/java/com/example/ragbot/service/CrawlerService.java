package com.example.ragbot.service;

import com.example.ragbot.model.Page;
import lombok.extern.slf4j.Slf4j;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.util.*;

@Slf4j
@Service
public class CrawlerService {

    public List<Page> crawl(String baseUrl, int maxPages) {
        log.info("Starting crawl of {} with maxPages={}", baseUrl, maxPages);
        
        String origin;
        String hostname;
        try {
            URI uri = new URI(baseUrl);
            origin = uri.getScheme() + "://" + uri.getHost();
            hostname = uri.getHost();
        } catch (Exception e) {
            log.error("Invalid base URL: {}", baseUrl);
            return Collections.emptyList();
        }

        Set<String> visited = new HashSet<>();
        Queue<String> queue = new LinkedList<>();
        List<Page> pages = new ArrayList<>();
        
        queue.add(baseUrl);

        while (!queue.isEmpty() && pages.size() < maxPages) {
            String url = queue.poll();
            if (visited.contains(url)) continue;
            visited.add(url);

            try {
                log.info("[{}/{}] Crawling: {}", pages.size() + 1, maxPages, url);
                Document doc = Jsoup.connect(url)
                        .userAgent("RAG-SupportBot/1.0 (educational crawler)")
                        .timeout(10000)
                        .get();

                String title = doc.title();
                if (title == null || title.isBlank()) {
                    title = doc.select("h1").first() != null ? doc.select("h1").first().text() : url;
                }

                String text = extractText(doc);
                
                if (text.length() > 100) {
                    List<String> links = extractLinks(doc, url, hostname);
                    pages.add(Page.builder()
                            .url(url)
                            .title(title)
                            .text(text)
                            .rawHtml(doc.html())
                            .links(links)
                            .build());

                    for (String link : links) {
                        if (!visited.contains(link) && !queue.contains(link)) {
                            queue.add(link);
                        }
                    }
                } else {
                    log.warn("Skipping {}: too little text", url);
                }

                // Respectful delay
                Thread.sleep(500);

            } catch (IOException | InterruptedException e) {
                log.warn("Error crawling {}: {}", url, e.getMessage());
            }
        }

        log.info("Crawl complete. {} pages collected.", pages.size());
        return pages;
    }

    private String extractText(Document doc) {
        doc.select("script, style, noscript, nav, header, footer, aside, [aria-hidden='true'], .cookie-banner, .ads").remove();
        Element main = doc.select("main, article, [role='main'], #content, .content, .docs-content").first();
        String content = (main != null) ? main.text() : doc.body().text();
        return content.replaceAll("\\s+", " ").replaceAll("\\n{3,}", "\n\n").trim();
    }

    private List<String> extractLinks(Document doc, String baseUrl, String hostname) {
        Elements elements = doc.select("a[href]");
        Set<String> links = new HashSet<>();
        for (Element el : elements) {
            String href = el.attr("abs:href");
            String normalized = normalize(href, hostname);
            if (normalized != null) links.add(normalized);
        }
        return new ArrayList<>(links);
    }

    private String normalize(String href, String targetHostname) {
        try {
            URI uri = new URI(href);
            if (uri.getHost() == null || !uri.getHost().equals(targetHostname)) return null;
            String path = uri.getPath();
            if (path == null) path = "/";
            if (path.endsWith("/") && path.length() > 1) path = path.substring(0, path.length() - 1);
            return uri.getScheme() + "://" + uri.getHost() + (path.isEmpty() ? "/" : path);
        } catch (Exception e) {
            return null;
        }
    }
}
