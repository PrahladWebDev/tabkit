const t = String.raw
const BIB = t`@article{knuth1984,
  title   = {Literate Programming},
  author  = {Knuth, Donald E.},
  journal = {The Computer Journal},
  volume  = {27},
  number  = {2},
  pages   = {97--111},
  year    = {1984}
}
@book{lamport1994,
  title     = {LaTeX: A Document Preparation System},
  author    = {Lamport, Leslie},
  publisher = {Addison-Wesley},
  year      = {1994}
}
`
export const TEMPLATES = [
  { name: 'Article', desc: 'Sections, math, a table and references', files: { 'main.tex': t`\documentclass[11pt,a4paper]{article}
\usepackage[T1]{fontenc}
\usepackage[margin=2.5cm]{geometry}
\usepackage{amsmath,amssymb}
\usepackage{graphicx}
\usepackage{booktabs}
\usepackage{hyperref}

\title{My Article}
\author{Your Name}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
A short summary of the work.
\end{abstract}

\section{Introduction}
Write here. This is \textbf{bold} and this is \emph{italic}.
A reference looks like this~\cite{knuth1984}.

\section{Method}\label{sec:method}
Equation~\eqref{eq:gauss} is the Gaussian integral.
\begin{equation}\label{eq:gauss}
  \int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}
\end{equation}

\begin{table}[htbp]
  \centering
  \caption{Results}\label{tab:results}
  \begin{tabular}{lcc}
    \toprule
    Method & Accuracy & Time \\
    \midrule
    First  & 91\% & 12 s \\
    Second & 94\% & 15 s \\
    \bottomrule
  \end{tabular}
\end{table}

\section{Conclusion}
Section~\ref{sec:method} and Table~\ref{tab:results} show the main points~\cite{lamport1994}.

\bibliographystyle{plain}
\bibliography{references}
\end{document}
`, 'references.bib': BIB } },
  { name: 'Resume', desc: 'One page, clean headings', files: { 'main.tex': t`\documentclass[10pt,a4paper]{article}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage[margin=1.6cm]{geometry}
\usepackage{titlesec,enumitem,fontawesome5}
\usepackage[hidelinks]{hyperref}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\titleformat{\section}{\large\bfseries}{}{0pt}{}[\titlerule]
\titlespacing*{\section}{0pt}{10pt}{6pt}
\setlist[itemize]{leftmargin=1.2em,itemsep=2pt,topsep=3pt}
\newcommand{\entry}[4]{\textbf{#1}\hfill #2\\\textit{#3}\hfill\textit{#4}}

\begin{document}
\begin{center}
  {\Huge\bfseries Your Name}\\[6pt]
  \faPhone\ +00 00000 00000 \quad
  \faEnvelope\ \href{mailto:you@example.com}{you@example.com} \quad
  \faGithub\ \href{https://github.com/you}{github.com/you}
\end{center}

\section{Experience}
\entry{Company Name}{City}{Job title}{Month Year -- Present}
\begin{itemize}
  \item What you built, with the result in numbers.
  \item Another result you are proud of.
\end{itemize}

\section{Projects}
\textbf{Project Name} \hfill \textit{Tools used}
\begin{itemize}
  \item What it does and who uses it.
\end{itemize}

\section{Education}
\entry{University Name}{City}{Degree}{Year -- Year}

\section{Skills}
\textbf{Languages:} one, two, three\\
\textbf{Tools:} one, two, three
\end{document}
` } },
  { name: 'Presentation', desc: 'Slides made with Beamer', files: { 'main.tex': t`\documentclass[aspectratio=169]{beamer}
\usetheme{Madrid}
\usepackage{tikz}

\title{Presentation Title}
\author{Your Name}
\date{\today}

\begin{document}

\begin{frame}
  \titlepage
\end{frame}

\begin{frame}{Main points}
  \begin{itemize}
    \item<1-> First point
    \item<2-> Second point
    \item<3-> Third point
  \end{itemize}
\end{frame}

\begin{frame}{How it works}
  \centering
  \begin{tikzpicture}[box/.style={draw,rounded corners,fill=blue!10,minimum width=2.4cm,minimum height=1cm}]
    \node[box] (a) {Input};
    \node[box] (b) at (4,0) {Process};
    \node[box] (c) at (8,0) {Output};
    \draw[->,thick] (a) -- (b);
    \draw[->,thick] (b) -- (c);
  \end{tikzpicture}
\end{frame}

\end{document}
` } },
  { name: 'IEEE paper', desc: 'Two-column conference format', files: { 'main.tex': t`\documentclass[conference]{IEEEtran}
\usepackage{cite,amsmath,amssymb,graphicx,booktabs}

\begin{document}
\title{Paper Title}
\author{\IEEEauthorblockN{Your Name}
\IEEEauthorblockA{Department, University\\
you@example.com}}
\maketitle

\begin{abstract}
State the problem, the approach and the main result.
\end{abstract}

\begin{IEEEkeywords}
first, second, third
\end{IEEEkeywords}

\section{Introduction}
Introduce the problem~\cite{knuth1984}.

\section{Proposed Method}
\begin{equation}
  y = \sigma(Wx + b)
\end{equation}

\section{Results}
Describe the results.

\section{Conclusion}
Sum up~\cite{lamport1994}.

\bibliographystyle{IEEEtran}
\bibliography{references}
\end{document}
`, 'references.bib': BIB } },
  { name: 'Project report', desc: 'Title page, contents and chapter files', files: { 'main.tex': t`\documentclass[12pt,a4paper]{report}
\usepackage[T1]{fontenc}
\usepackage[margin=2.5cm]{geometry}
\usepackage{graphicx,amsmath,setspace}
\usepackage[hidelinks]{hyperref}
\onehalfspacing

\begin{document}

\begin{titlepage}
  \centering
  \vspace*{3cm}
  {\Huge\bfseries Project Title\par}
  \vspace{1.5cm}
  {\Large Submitted by\par}
  {\Large\bfseries Your Name\par}
  \vfill
  {\large Department, College\par}
  {\large \today\par}
\end{titlepage}

\tableofcontents

\include{chapters/introduction}
\include{chapters/design}

\bibliographystyle{plain}
\bibliography{references}
\end{document}
`, 'chapters/introduction.tex': t`\chapter{Introduction}
\section{Background}
Explain the background~\cite{knuth1984}.

\section{Objectives}
\begin{enumerate}
  \item First objective
  \item Second objective
\end{enumerate}
`, 'chapters/design.tex': t`\chapter{System Design}
Describe the design~\cite{lamport1994}.
`, 'references.bib': BIB } },
  { name: 'Homework', desc: 'Numbered problems with solutions', files: { 'main.tex': t`\documentclass[11pt]{article}
\usepackage[margin=2.5cm]{geometry}
\usepackage{amsmath,amssymb,amsthm,fancyhdr}
\setlength{\headheight}{14pt}
\pagestyle{fancy}
\lhead{Your Name}\chead{Course 101}\rhead{Homework 1}
\newcounter{problem}
\newenvironment{problem}{\stepcounter{problem}\subsection*{Problem \theproblem}}{}
\newenvironment{solution}{\begin{proof}[Solution]}{\end{proof}}

\begin{document}

\begin{problem}
Show that the sum of the first $n$ positive integers is $\frac{n(n+1)}{2}$.
\end{problem}
\begin{solution}
Write the sum forwards and backwards and add the two:
\begin{align*}
  2S &= (1+n) + (2+(n-1)) + \cdots + (n+1) \\
     &= n(n+1).
\end{align*}
So $S = \frac{n(n+1)}{2}$.
\end{solution}

\end{document}
` } },
  { name: 'Hindi + English', desc: 'Devanagari text with XeLaTeX', files: { 'main.tex': t`\documentclass[12pt]{article}
\usepackage[margin=2.5cm]{geometry}
\usepackage{fontspec}
\newfontfamily\hindi{Lohit-Devanagari.ttf}[Script=Devanagari,AutoFakeBold=1.5]
\newcommand{\hi}[1]{{\hindi #1}}

\begin{document}
\section*{\hi{परिचय} (Introduction)}
\hi{यह दस्तावेज़ लाटेक में लिखा गया है।}

You can mix English and \hi{हिन्दी} in one line.
\end{document}
` } },
  { name: 'Letter', desc: 'Formal letter', files: { 'main.tex': t`\documentclass[11pt]{letter}
\usepackage[margin=2.5cm]{geometry}
\signature{Your Name}
\address{Your Street \\ Your City}

\begin{document}
\begin{letter}{Recipient Name \\ Company \\ City}
\opening{Dear Sir or Madam,}

Write the letter here.

\closing{Yours faithfully,}
\end{letter}
\end{document}
` } },
  { name: 'Blank', desc: 'An empty document', files: { 'main.tex': t`\documentclass{article}

\begin{document}

Hello.

\end{document}
` } },
]
// The old editor kept one text without a preamble. Give it one so it compiles.
export const wrapOld = (s) => (s.includes('\\documentclass') ? s : t`\documentclass{article}
\usepackage{amsmath,graphicx,hyperref}

\begin{document}
` + s.trimEnd() + '\n\n\\end{document}\n')
