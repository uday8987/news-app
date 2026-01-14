// ====== CONFIG: Insert your API keys ======
const NEWS_API_KEY = "e14ee24694fa4563a3de2a01b66252f0"; // https://newsapi.org/
const YT_API_KEY   = "AIzaSyAvVGCiujyMuq4jAkZp7mCETxH0OF0dzU4"; // https://console.cloud.google.com/apis

// ====== DOM refs ======
const trendingMediaEl = document.getElementById("trendingMedia");
const lastUpdatedEl   = document.getElementById("lastUpdated");
const resultsGridEl   = document.getElementById("resultsGrid");
const resultMetaEl    = document.getElementById("resultMeta");
const emptyStateEl    = document.getElementById("emptyState");
const searchForm      = document.getElementById("searchForm");
const searchInput     = document.getElementById("searchInput");
const countrySelect   = document.getElementById("countrySelect");

// ====== Utils ======
const formatTime = (iso) => new Date(iso).toLocaleString();
const setYear = () => (document.getElementById("year").textContent = new Date().getFullYear());

const safeText = (str, fallback = "Untitled") =>
  (str && typeof str === "string" ? str : fallback);

const safeImage = (url) =>
  (url && url.startsWith("http") ? url : "https://images.unsplash.com/photo-1520975922284-9bcd8c1f3e4b?q=80&w=1200&auto=format&fit=crop");

// ====== Fetch: NewsAPI (Top headlines + search) ======
async function fetchTopHeadlines(country = "in", pageSize = 6) {
  const url = `https://newsapi.org/v2/top-headlines?country=${country}&pageSize=${pageSize}&apiKey=${NEWS_API_KEY}`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.status !== "ok") throw new Error(data.message || "Failed to fetch headlines");
  return data.articles || [];
}

async function fetchSearchNews(query, pageSize = 20) {
  const url = `https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&language=en&sortBy=publishedAt&pageSize=${pageSize}&apiKey=${NEWS_API_KEY}`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.status !== "ok") throw new Error(data.message || "Failed to fetch search results");
  return data.articles || [];
}

// ====== Fetch: YouTube trending news videos ======
async function fetchTrendingVideos(regionCode = "IN", maxResults = 6) {
  // Query for news-related trending videos
  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=${maxResults}&q=news&regionCode=${regionCode}&type=video&order=date&key=${YT_API_KEY}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!data.items) throw new Error("Failed to fetch YouTube videos");
  return data.items.map(item => ({
    title: item.snippet.title,
    videoId: item.id.videoId,
    thumbnail: item.snippet.thumbnails?.high?.url,
    channel: item.snippet.channelTitle,
    publishedAt: item.snippet.publishedAt
  }));
}

// ====== Render: Trending carousel (images + videos) ======
function renderTrendingCarousel(headlines = [], videos = []) {
  trendingMediaEl.innerHTML = "";

  const slides = [];

  // Image slides from headlines
  headlines.forEach((a, idx) => {
    const active = idx === 0 ? "active" : "";
    slides.push(`
      <div class="carousel-item ${active}">
        <img src="${safeImage(a.urlToImage)}" alt="${safeText(a.title)}">
        <div class="carousel-caption d-none d-md-block text-start">
          <span class="badge badge-source me-2">${safeText(a.source?.name, "Source")}</span>
          <h5 class="mb-1">${safeText(a.title)}</h5>
          <p class="small mb-2">${safeText(a.description, "")}</p>
          <a href="${a.url}" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Read full story</a>
        </div>
      </div>
    `);
  });

  // Video slides from YouTube
  videos.forEach((v, idx) => {
    const active = headlines.length === 0 && idx === 0 ? "active" : "";
    slides.push(`
      <div class="carousel-item ${active}">
        <iframe
          src="https://www.youtube.com/embed/${v.videoId}"
          title="${safeText(v.title)}"
          frameborder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
        ></iframe>
        <div class="carousel-caption d-none d-md-block text-start">
          <span class="badge badge-source me-2">${safeText(v.channel, "YouTube")}</span>
          <h5 class="mb-1">${safeText(v.title)}</h5>
          <p class="small mb-2">Published: ${formatTime(v.publishedAt)}</p>
          <a href="https://www.youtube.com/watch?v=${v.videoId}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-light">Watch on YouTube</a>
        </div>
      </div>
    `);
  });

  trendingMediaEl.innerHTML = slides.join("");
  lastUpdatedEl.textContent = `Updated ${new Date().toLocaleTimeString()}`;
}

// ====== Render: Search results grid ======
function renderResults(articles = []) {
  resultsGridEl.innerHTML = "";
  emptyStateEl.classList.toggle("d-none", articles.length > 0);
  resultMetaEl.textContent = articles.length ? `${articles.length} articles` : "";

  const cards = articles.map(a => `
    <div class="col-12 col-md-6 col-lg-4">
      <div class="card h-100">
        <img src="${safeImage(a.urlToImage)}" class="card-img-top" alt="${safeText(a.title)}">
        <div class="card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-start mb-2">
            <span class="badge badge-source">${safeText(a.source?.name, "Source")}</span>
            <span class="text-muted small">${formatTime(a.publishedAt)}</span>
          </div>
          <h5 class="card-title">${safeText(a.title)}</h5>
          <p class="card-text">${safeText(a.description, "No description available.")}</p>
          <div class="mt-auto d-flex gap-2">
            <a href="${a.url}" target="_blank" rel="noopener" class="btn btn-sm btn-dark">Read</a>
            <button class="btn btn-sm btn-outline-dark" onclick="shareArticle('${encodeURIComponent(a.url)}')">Share</button>
          </div>
        </div>
      </div>
    </div>
  `);

  resultsGridEl.innerHTML = cards.join("");
}

// ====== Share (Web Share API fallback) ======
function shareArticle(encodedUrl) {
  const url = decodeURIComponent(encodedUrl);
  if (navigator.share) {
    navigator.share({ title: "Global News", url });
  } else {
    navigator.clipboard.writeText(url);
    alert("Link copied to clipboard!");
  }
}

// ====== Init: Load trending + default search ======
async function init() {
  setYear();
  try {
    const country = countrySelect.value || "in";
    const [headlines, videos] = await Promise.all([
      fetchTopHeadlines(country, 6),
      fetchTrendingVideos(country.toUpperCase(), 6)
    ]);
    renderTrendingCarousel(headlines, videos);

    // Default search: today’s top headlines keywords
    const defaultQuery = "breaking OR politics OR technology OR sports";
    const results = await fetchSearchNews(defaultQuery, 18);
    renderResults(results);
  } catch (err) {
    console.error(err);
    lastUpdatedEl.textContent = "Failed to load trending content.";
  }
}

// ====== Search handler ======
searchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const query = searchInput.value.trim();
  const country = countrySelect.value || "in";

  if (!query) {
    searchInput.classList.add("is-invalid");
    return;
  }
  searchInput.classList.remove("is-invalid");

  try {
    resultMetaEl.textContent = "Searching…";
    const results = await fetchSearchNews(query, 24);
    renderResults(results);

    // Refresh trending for selected country
    const [headlines, videos] = await Promise.all([
      fetchTopHeadlines(country, 6),
      fetchTrendingVideos(country.toUpperCase(), 6)
    ]);
    renderTrendingCarousel(headlines, videos);
  } catch (err) {
    console.error(err);
    emptyStateEl.classList.remove("d-none");
    resultMetaEl.textContent = "Error fetching results.";
  }
});

// ====== Start ======
init();