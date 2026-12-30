'use client'
import cx from 'classnames'
import { useEffect, useState } from 'react'

import { NAVIGATIONS } from '../../../lib/constants'
import { isCurrentNav } from '../../../lib/navigation'

type Props = {
  currentPath?: string
}

const NavLinks = ({ currentPath }: Props) => {
  const [clientPath, setClientPath] = useState('')

  useEffect(() => {
    if (currentPath === undefined) {
      setClientPath(window.location.pathname)
    }
  }, [currentPath])

  const pathname = currentPath ?? clientPath

  return (
    <div className="hidden sm:ml-6 sm:block">
      <div className="flex space-x-4">
        {NAVIGATIONS.map(item => {
          const current = isCurrentNav(pathname, item)
          return (
            <a
              key={item.name}
              href={item.href}
              className={cx(
                current
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-300 hover:bg-gray-700 hover:text-white',
                'px-3 py-2 rounded-md text-sm font-medium'
              )}
              aria-current={current ? 'page' : undefined}
            >
              {item.name}
            </a>
          )
        })}
      </div>
    </div>
  )
}

export default NavLinks
