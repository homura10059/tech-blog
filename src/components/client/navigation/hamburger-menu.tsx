'use client'
import { Disclosure } from '@headlessui/react'
import cx from 'classnames'
import { useEffect, useState } from 'react'

import { NAVIGATIONS } from '../../../lib/constants'
import { isCurrentNav } from '../../../lib/navigation'

type Props = {
  currentPath?: string
}

const HamburgerMenu = ({ currentPath }: Props) => {
  const [clientPath, setClientPath] = useState('')

  useEffect(() => {
    if (currentPath === undefined) {
      setClientPath(window.location.pathname)
    }
  }, [currentPath])

  const pathname = currentPath ?? clientPath

  return (
    <Disclosure.Panel className="sm:hidden">
      <div className="space-y-1 px-2 pb-3 pt-2">
        {NAVIGATIONS.map(item => {
          const current = isCurrentNav(pathname, item)
          return (
            <Disclosure.Button
              key={item.name}
              as="a"
              href={item.href}
              className={cx(
                current
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-300 hover:bg-gray-700 hover:text-white',
                'block px-3 py-2 rounded-md text-base font-medium'
              )}
              aria-current={current ? 'page' : undefined}
            >
              {item.name}
            </Disclosure.Button>
          )
        })}
      </div>
    </Disclosure.Panel>
  )
}

export default HamburgerMenu
