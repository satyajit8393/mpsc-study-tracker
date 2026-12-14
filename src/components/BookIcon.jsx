import React from 'react'
import { bookIconColor, bookIconLetters } from '../bookNames.js'

// A small generic colored "cover" badge next to a book name (no real cover
// photos are available) -- hovering it pops up a larger copy with the full
// book name, like a book-cover preview.
export default function BookIcon({ subject, book, bookName }) {
  const color = bookIconColor(subject)
  const letters = bookIconLetters(book)
  return (
    <span className="book-icon-wrap">
      <span className="book-icon" style={{ background: color }}>{letters}</span>
      <span className="book-icon-popup">
        <span className="book-icon-popup-cover" style={{ background: color }}>{letters}</span>
        <span className="book-icon-popup-label">{bookName}</span>
      </span>
    </span>
  )
}
