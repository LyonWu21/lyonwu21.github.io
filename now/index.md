---
layout: page
title: Now
eyebrow: RECENTLY
subtitle: 相比履历式的静态介绍，这里记录我当前正在研究、构建与关注的事情。
permalink: /now/
---

<div class="now-grid">
  <div class="now-card">
    <h3>Building · 构建</h3>
    <p>持续迭代 AI 辅助教育与互动应用原型，并把这处个人站点打造成长期沉淀的公开笔记空间。</p>
  </div>
  <div class="now-card">
    <h3>Learning · 探索</h3>
    <p>关注 AI Agent 工作流、多模态生成（ComfyUI）以及更高效的前端与科研工程工具链。</p>
  </div>
  <div class="now-card">
    <h3>Life · 生活</h3>
    <p>保持摄影、阅读、音乐与游戏的日常节奏，把值得记住的片段留在这里。</p>
  </div>
</div>

<section>
  <div class="section-header">
    <h2 class="section-title">Timeline · 简短动态</h2>
  </div>

  {% if site.data.timeline.size > 0 %}
    <div class="timeline">
      {% for item in site.data.timeline %}
        <div class="timeline-item">
          <div class="timeline-meta">
            <time class="timeline-date" datetime="{{ item.date }}">{{ item.date }}</time>
            {% if item.tag %}
              <span class="category-pill">{{ item.tag }}</span>
            {% endif %}
          </div>
          <p class="timeline-content">{{ item.content }}</p>
        </div>
      {% endfor %}
    </div>
  {% else %}
    <div class="empty-state">暂无动态记录。</div>
  {% endif %}
</section>
