---
layout: post
title: Git Tutorial
date: 2026-07-08
categories: [Notes]
tags: [Git, GitHub, DevTools]
description: "Git 与 GitHub 的基本概念、本地与远程协作流程、常用命令速查以及 git bundle 简介。"
permalink: /gittutorial/
---

## Git 与 GitHub 的区别

- **Git**：一个分布式版本管理工具，用于在本地追踪代码或文档的变更历史。
- **GitHub**：基于 Git 的云端代码托管与协作平台，支持多人协作、Issue 跟踪与 Pull Request 流程。

## 安装与配置参考

- [Git - 安装 Git](https://git-scm.com/book/zh/v2/%E8%B5%B7%E6%AD%A5-%E5%AE%89%E8%A3%85-Git)
- [GitHub 官网](https://github.com/)
- 在项目根目录通过 `.gitignore` 指定不需要纳入版本控制的文件与目录。

## 常用 Git 命令

```bash
git init
git add
git commit [-amend] [--no-edit]

git tag [-a] <标签名> <状态> [-m] <标签描述>

git log --oneline
git status

git remote
git push

git clone
git pull
```

![Git 常用命令示意图](/assets/images/posts/2026-07-08-git-tutorial/git-command-example.png)

## git bundle

C 语言实训课上学生提到的，这个命令平常比较少见，是用于离线打包本地仓库的。通常是离线打包之后拷贝给别人，让别人可以同步你的文件状态，但是无法共享实时协作历史，所以并不方便。

## Pull Request

在多人协作或向开源仓库贡献代码时，通常先在自己的分支或 Fork 仓库中完成提交，再发起 Pull Request（PR）请求代码审查并合入目标分支。
